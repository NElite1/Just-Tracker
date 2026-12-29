import { describe, expect, it } from 'vitest'
import { isNative, platform, system } from './platform.js'

describe('where the app runs', () => {
  it('is the website in an ordinary browser', () => {
    expect(platform()).toBe('web')
    expect(isNative()).toBe(false)
  })

  it('knows which app fits this device', () => {
    const on = (userAgent) => system({ userAgent })
    // Android says it is a Linux too.
    expect(on('Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/140 Mobile')).toBe('android')
    expect(on('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows')
    expect(on('Mozilla/5.0 (X11; Ubuntu; Linux x86_64)')).toBe('linux')
    expect(on('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(null)
    expect(on('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(null)
  })
})
