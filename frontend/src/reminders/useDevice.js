// The reminder settings of this device, for the screens.

import { useSyncExternalStore } from 'react'
import { toKey } from '../lib/dates.js'
import { isStandalone } from '../shell/install.js'
import { platform } from '../shell/platform.js'
import { changeDevice, readDevice } from './device.js'
import { keysBefore } from './due.js'
import { testMessage } from './messages.js'
import { notifier } from './notifier.js'
import { quiet, show } from './wake.js'

let state = null
const listeners = new Set()

function setState(next) {
  state = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** { on, keepToday } of this device, or null until it has been read. */
export const useDevice = () => useSyncExternalStore(subscribe, () => state)

export const loadDevice = () =>
  readDevice().then(setState, (error) => {
    console.warn('Just-Tracker could not read the reminder settings of this device', error)
    setState({ on: false, keepToday: false })
  })

// Permission is given and taken away outside the app, so look again on return.
function subscribeToState(listener) {
  const events = [
    [document, 'visibilitychange'],
    [window, 'focus'],
    [navigator.serviceWorker, 'controllerchange'],
  ]
  for (const [target, name] of events) target?.addEventListener(name, listener)
  const stop = subscribe(listener)
  return () => {
    stop()
    for (const [target, name] of events) target?.removeEventListener(name, listener)
  }
}

/**
 * Whether this device can notify, and if not, why:
 * - `later`: the Android app, which has no reminders yet
 * - `browser`: a tab of a browser. Only the installed app notifies.
 * - `unsupported`: no notifications here, or no service worker, as with `npm run dev`
 * - `blocked`: the user or the system said no
 * - `ask`: not allowed yet, or not any more
 * - `ready`: allowed
 */
export function notifyState() {
  if (platform() === 'android') return 'later'
  if (platform() === 'web') {
    if (!isStandalone()) return 'browser'
    if (!navigator.serviceWorker?.controller) return 'unsupported'
  }
  if (!('Notification' in window)) return 'unsupported'
  return { denied: 'blocked', granted: 'ready' }[Notification.permission] ?? 'ask'
}

export const useNotifyState = () => useSyncExternalStore(subscribeToState, notifyState)

// On an iPhone the buttons of a notification don't show, and every change of the
// list could pop up again. So only Android starts with the list on.
const likesToday = () => /Android/.test(navigator.userAgent)

/** Asks for permission first. False when the answer was no. */
export async function turnOn(data, now = new Date()) {
  if ((await Notification.requestPermission()) !== 'granted') {
    setState({ ...state }) // the state may now be `blocked`
    return false
  }
  const { keepToday } = await readDevice()
  setState(
    await changeDevice({
      on: true,
      keepToday: keepToday ?? likesToday(),
      away: null,
      // What was set for earlier today should not all ring at once now.
      rung: { day: toKey(now), keys: keysBefore(now, data) },
    }),
  )
  // Chrome and Edge wake an installed app now and then, at times they choose.
  // Where that works, the Today notification moves on to the new day by itself.
  notifier()
    .then((ready) => ready.periodicSync?.register('today', { minInterval: 12 * 3_600_000 }))
    .catch(() => {})
  return true
}

export async function turnOff() {
  setState(await changeDevice({ on: false }))
  await quiet(await notifier())
}

export async function keepToday(keep) {
  setState(await changeDevice({ keepToday: keep, away: null }))
  if (keep) return
  for (const notification of await (await notifier()).getNotifications({ tag: 'today' })) notification.close()
}

export const sendTest = async () => show(await notifier(), 'test', testMessage(), { loud: true, kind: 'test', to: '#/reminders' })
