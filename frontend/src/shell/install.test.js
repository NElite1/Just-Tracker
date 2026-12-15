import { afterEach, describe, expect, it, vi } from 'vitest'
import { install, installState, listenForInstall, resetInstall } from './install.js'

const target = new EventTarget()
listenForInstall(target)

function offerInstall(outcome = 'accepted') {
  const event = new Event('beforeinstallprompt', { cancelable: true })
  event.prompt = vi.fn(async () => {})
  event.userChoice = Promise.resolve({ outcome })
  target.dispatchEvent(event)
  return event
}

afterEach(() => {
  resetInstall()
  vi.restoreAllMocks()
})

describe('installing', () => {
  it('has nothing to offer until the browser says it can install', () => {
    expect(installState()).toBe('none')
  })

  it('keeps the browser’s offer for its own button, and uses it once', async () => {
    const offer = offerInstall()
    expect(offer.defaultPrevented).toBe(true)
    expect(installState()).toBe('ready')

    expect(await install()).toBe('accepted')
    expect(offer.prompt).toHaveBeenCalledOnce()
    expect(installState()).toBe('none')
    expect(await install()).toBe('unavailable')
  })

  it('knows when it is installed', () => {
    offerInstall()
    target.dispatchEvent(new Event('appinstalled'))
    expect(installState()).toBe('installed')
  })

  it('knows when it already runs as the app', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === '(display-mode: standalone)',
      addEventListener() {},
      removeEventListener() {},
    }))
    expect(installState()).toBe('installed')
  })

  it('explains the steps on an iPhone', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')
    expect(installState()).toBe('ios')
  })
})
