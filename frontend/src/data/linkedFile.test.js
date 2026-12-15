import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lastSaved } from './backupFile.js'
import { autoSave, linkFile, restoreLink, unlinkFile, useLinkedFile } from './linkedFile.js'
import { emptyData } from './model.js'
import { renderHook } from '@testing-library/react'

/** Stands in for a file the browser lets the page write to. */
function fakeFile(permission = 'granted') {
  const file = {
    name: 'just-tracker.json',
    written: [],
    queryPermission: vi.fn(async () => permission),
    requestPermission: vi.fn(async () => 'granted'),
    createWritable: vi.fn(async () => {
      let text = ''
      return {
        write: async (part) => {
          text += part
        },
        close: async () => file.written.push(text),
      }
    }),
  }
  return file
}

const data = { ...emptyData(), profile: { ...emptyData().profile, name: 'Ann' } }
const status = () => renderHook(() => useLinkedFile()).result.current

beforeEach(() => {
  window.showSaveFilePicker = vi.fn()
})

afterEach(async () => {
  await unlinkFile()
  delete window.showSaveFilePicker
})

describe('a linked file', () => {
  it('gets everything at once, then every change', async () => {
    const file = fakeFile()
    window.showSaveFilePicker.mockResolvedValue(file)

    expect(await linkFile(data, '2026-12-16')).toBe(true)
    expect(window.showSaveFilePicker.mock.calls[0][0].suggestedName).toBe('just-tracker.json')
    expect(status()).toEqual({ status: 'on', name: 'just-tracker.json' })
    expect(JSON.parse(file.written[0]).profile.name).toBe('Ann')
    expect(lastSaved()).not.toBeNull()

    await autoSave({ ...data, profile: { ...data.profile, name: 'Anna' } })
    expect(JSON.parse(file.written[1]).profile.name).toBe('Anna')
  })

  it('changes nothing when the picker is closed', async () => {
    window.showSaveFilePicker.mockRejectedValue(Object.assign(new Error('closed'), { name: 'AbortError' }))
    expect(await linkFile(data, '2026-12-16')).toBe(false)
    expect(status().status).toBe('none')
  })

  it('comes back paused after a restart, and writes nothing until allowed', async () => {
    const file = fakeFile('prompt')
    await restoreLink(async () => file)
    expect(status()).toEqual({ status: 'paused', name: 'just-tracker.json' })
    await autoSave(data)
    expect(file.written).toHaveLength(0)
  })

  it('says so when the file can no longer be written', async () => {
    const file = fakeFile()
    window.showSaveFilePicker.mockResolvedValue(file)
    await linkFile(data, '2026-12-16')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    file.createWritable.mockRejectedValue(new Error('gone'))
    await autoSave(data)
    expect(status().status).toBe('failed')
  })
})
