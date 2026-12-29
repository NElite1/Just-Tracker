import { clear, createStore } from 'idb-keyval'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { platform } from '../shell/platform.js'
import { readDevice } from './device.js'
import { notifier, onPressed } from './notifier.js'
import { notifyState } from './useDevice.js'

vi.mock('../shell/platform.js', () => ({ platform: vi.fn(() => 'desktop') }))

let made
class FakeNotification {
  static permission = 'granted'
  constructor(title, options) {
    // As browsers do: only a service worker may show buttons.
    if (options.actions?.length) throw new TypeError('Actions are only supported for persistent notifications')
    Object.assign(this, { title, ...options })
    made.push(this)
  }
  close() {
    this.closed = true
    this.onclose?.()
  }
}

beforeEach(async () => {
  made = []
  platform.mockReturnValue('desktop')
  vi.stubGlobal('Notification', FakeNotification)
  vi.stubGlobal('desktop', { show: vi.fn() })
  await clear(createStore('just-tracker-reminders', 'device'))
})
afterEach(async () => {
  platform.mockReturnValue('desktop')
  for (const notification of await (await notifier()).getNotifications()) notification.close()
  vi.unstubAllGlobals()
})

const buttons = [{ action: 'log', title: 'Done' }]

describe('notifications of the desktop app', () => {
  it('come without buttons, and are found again by their tag', async () => {
    const page = await notifier()
    await page.showNotification('Gym', { tag: 'goal-g', actions: buttons, data: { kind: 'goal' } })
    await page.showNotification('Today', { tag: 'today', data: { kind: 'today', day: '2026-06-10' } })
    expect(await page.getNotifications()).toHaveLength(2)
    const [gym] = await page.getNotifications({ tag: 'goal-g' })
    expect(gym).toMatchObject({ title: 'Gym', data: { kind: 'goal' } })
    gym.close()
    expect(made[0].closed).toBe(true)
    expect(await page.getNotifications()).toHaveLength(1)
  })

  it('bring the app to the front and open their page when pressed', async () => {
    const page = await notifier()
    const open = vi.fn()
    const stop = onPressed(open)
    await page.showNotification('Test', { tag: 'test', data: { kind: 'test', to: '#/reminders' } })
    made[0].onclick()
    expect(window.desktop.show).toHaveBeenCalledOnce()
    expect(open).toHaveBeenCalledWith('#/reminders')
    expect(made[0].closed).toBe(true)

    stop()
    await page.showNotification('Gym', { tag: 'goal-g', data: { kind: 'goal' } })
    made[1].onclick()
    expect(open).toHaveBeenCalledOnce()
  })

  it('keep today’s list away for the day only when the user closed it', async () => {
    const page = await notifier()
    const today = { tag: 'today', data: { kind: 'today', day: '2026-06-10' } }
    await page.showNotification('1 of 2', today)
    await page.showNotification('2 of 2', today)
    made[0].onclose() // replaced by the second
    const [list] = await page.getNotifications()
    list.close() // by the app
    expect((await readDevice()).away).toBe(null)

    await page.showNotification('2 of 2', today)
    made[2].onclose() // by the user
    await vi.waitFor(async () => expect((await readDevice()).away).toBe('2026-06-10'))
  })
})

describe('whether this device can notify', () => {
  it('needs no service worker in the desktop app, and is still to come on Android', () => {
    expect(notifyState()).toBe('ready')
    platform.mockReturnValue('android')
    expect(notifyState()).toBe('later')
    platform.mockReturnValue('web')
    expect(notifyState()).toBe('browser')
  })
})
