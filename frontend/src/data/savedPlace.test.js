import { clear, createStore } from 'idb-keyval'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { platform } from '../shell/platform.js'
import { lastSaved, saveBackup } from './backupFile.js'
import { emptyData } from './model.js'
import { canReplace, forgetPlace } from './savedPlace.js'

vi.mock('../shell/platform.js', () => ({ platform: vi.fn(() => 'web') }))
const android = vi.hoisted(() => ({ save: vi.fn(), replace: vi.fn() }))
vi.mock('@capacitor/core', () => ({ registerPlugin: () => android }))

/** Stands in for a file on the computer. Like the real one, it only changes when the writing is finished. */
function fakeFile() {
  const file = { content: null, permission: 'granted', isGone: false }
  file.requestPermission = async () => file.permission
  file.getFile = async () => {
    if (file.isGone) throw new DOMException('', 'NotFoundError')
  }
  file.createWritable = async () => {
    let next
    return { write: async (blob) => (next = await blob.text()), close: async () => (file.content = next) }
  }
  return file
}

const person = (name) => ({ ...emptyData(), profile: { ...emptyData().profile, name } })
const nameIn = ({ content }) => JSON.parse(content).profile.name
const save = (name, options) => saveBackup(person(name), '2026-12-29', options)
let picker

beforeEach(async () => {
  platform.mockReturnValue('web')
  picker = vi.fn()
  vi.stubGlobal('showSaveFilePicker', picker)
  // Handles can't be stored in the stand-in database. What is remembered while the app is open is enough here.
  await forgetPlace()
  await clear(createStore('just-tracker-device', 'files'))
})
afterEach(() => vi.unstubAllGlobals())

describe('saving the data file again on a computer', () => {
  it('asks for a place once, then replaces that file', async () => {
    const file = fakeFile()
    picker.mockResolvedValueOnce(file)
    expect(await save('Ann')).toBe('saved')
    expect(picker).toHaveBeenCalledWith({ suggestedName: 'just-tracker.json' })
    expect(await save('Anna')).toBe('replaced')
    expect(nameIn(file)).toBe('Anna')
    expect(picker).toHaveBeenCalledOnce()
  })

  it('asks again when the file was deleted or moved', async () => {
    const [first, second] = [fakeFile(), fakeFile()]
    picker.mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    await save('Ann')
    first.isGone = true
    expect(await save('Anna')).toBe('saved')
    expect(nameIn(second)).toBe('Anna')
  })

  it('leaves the older file alone when it may not write, or the user backs out', async () => {
    const file = fakeFile()
    picker.mockResolvedValueOnce(file)
    await save('Ann', { now: new Date(2026, 0, 1) })
    const before = lastSaved()
    file.permission = 'denied'
    expect(await save('Anna')).toBe('cancelled')
    picker.mockRejectedValueOnce(new DOMException('', 'AbortError'))
    expect(await save('Anna', { where: 'new' })).toBe('cancelled')
    expect(nameIn(file)).toBe('Ann')
    expect(lastSaved()).toBe(before)
  })

  it('replaces the file at the new place after one was picked', async () => {
    const [first, second] = [fakeFile(), fakeFile()]
    picker.mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    await save('Ann')
    await save('Anna', { where: 'new' })
    await save('Annie')
    expect([nameIn(first), nameIn(second)]).toEqual(['Ann', 'Annie'])
  })

  it('never puts a separate copy or the demo in place of the user’s file', async () => {
    const [mine, copy, demo] = [fakeFile(), fakeFile(), fakeFile()]
    picker.mockResolvedValueOnce(mine).mockResolvedValueOnce(copy).mockResolvedValueOnce(demo)
    await save('Ann')
    const before = lastSaved()
    await save('Example', { demo: true, now: new Date(2030, 0, 1) })
    expect(lastSaved()).toBe(before)
    await save('Before opening', { where: 'apart' })
    expect(picker).toHaveBeenLastCalledWith({ suggestedName: 'just-tracker-2026-12-29.json' })
    expect(nameIn(mine)).toBe('Ann')
    expect(await save('Anna')).toBe('replaced')
    expect(nameIn(mine)).toBe('Anna')
  })

  it('asks for a place again once it was forgotten', async () => {
    const [first, second] = [fakeFile(), fakeFile()]
    picker.mockResolvedValueOnce(first).mockResolvedValueOnce(second)
    await save('Ann')
    await forgetPlace()
    await save('New start')
    expect(nameIn(first)).toBe('Ann')
  })
})

describe('saving the data file again in the Android app', () => {
  it('replaces the file, also after a restart, and asks when it is gone', async () => {
    platform.mockReturnValue('android')
    android.save.mockResolvedValue({ place: 'content://files/1' })
    android.replace.mockResolvedValueOnce({ replaced: true }).mockResolvedValueOnce({ replaced: false })
    expect(await save('Ann')).toBe('saved')
    vi.resetModules()
    const restarted = await import('./backupFile.js')
    expect(await restarted.saveBackup(person('Anna'), '2026-12-29')).toBe('replaced')
    expect(android.replace.mock.calls[0][0].place).toBe('content://files/1')
    expect(await restarted.saveBackup(person('Anna'), '2026-12-29')).toBe('saved')
    expect(android.save).toHaveBeenCalledTimes(2)
  })
})

it('knows that phone browsers, Firefox and Safari can’t replace a file', () => {
  expect(canReplace()).toBe(true)
  vi.stubGlobal('showSaveFilePicker', undefined)
  expect(canReplace()).toBe(false)
})
