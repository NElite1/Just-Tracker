import { registerPlugin } from '@capacitor/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { platform } from '../shell/platform.js'
import { saveFile } from './saveFile.js'

vi.mock('../shell/platform.js', () => ({ platform: vi.fn(() => 'web') }))
vi.mock('@capacitor/core', () => {
  const plugin = { save: vi.fn() }
  return { registerPlugin: () => plugin }
})

const file = new File(['{"a":"ä"}'], 'data.json', { type: 'application/json' })
const android = registerPlugin('SaveFile')

afterEach(() => {
  vi.unstubAllGlobals()
  android.save.mockReset()
})

describe('saving a file in the Android app', () => {
  it('hands the whole file to the app, and tells whether it was saved', async () => {
    platform.mockReturnValue('android')
    android.save.mockResolvedValueOnce({ place: 'content://files/1' })
    expect(await saveFile(file)).toBe('saved')
    const { name, type, data } = android.save.mock.calls[0][0]
    expect([name, type]).toEqual(['data.json', 'application/json'])
    expect(new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)))).toBe('{"a":"ä"}')

    android.save.mockResolvedValueOnce({})
    expect(await saveFile(file)).toBe('cancelled')
  })
})

describe('saving a file in the desktop app', () => {
  it('writes it where the user chose', async () => {
    platform.mockReturnValue('desktop')
    const writable = { write: vi.fn(), close: vi.fn() }
    const picker = vi.fn(async () => ({ createWritable: async () => writable }))
    vi.stubGlobal('showSaveFilePicker', picker)
    expect(await saveFile(file)).toBe('saved')
    expect(picker).toHaveBeenCalledWith({ suggestedName: 'data.json' })
    expect(writable.write).toHaveBeenCalledWith(file)
    expect(writable.close).toHaveBeenCalledOnce()
  })

  it('does not count as saved when the user backs out, and a real problem is not hidden', async () => {
    platform.mockReturnValue('desktop')
    vi.stubGlobal('showSaveFilePicker', () => Promise.reject(new DOMException('', 'AbortError')))
    expect(await saveFile(file)).toBe('cancelled')
    vi.stubGlobal('showSaveFilePicker', () => Promise.reject(new DOMException('', 'SecurityError')))
    await expect(saveFile(file)).rejects.toThrow()
  })
})
