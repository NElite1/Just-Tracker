// Who shows the notifications. In a browser that is the service worker, so they
// also work while no window is open. The desktop app has none: there the page
// shows them itself, through an object with the same methods. Such
// notifications can't have buttons.

import { platform } from '../shell/platform.js'
import { changeDevice } from './device.js'

const shown = new Map() // by tag
const listeners = new Set()

const describe = (notification) => {
  const { tag, title, body, data } = notification
  const close = () => {
    // Forgotten first, so this doesn't look like the user swiped it away.
    if (shown.get(tag) === notification) shown.delete(tag)
    notification.close()
  }
  return { tag, title, body, data, close }
}

const page = {
  async showNotification(title, options) {
    const notification = new Notification(title, { ...options, actions: undefined })
    const { tag, data } = notification
    shown.set(tag, notification)
    notification.onclick = () => {
      // A minimized window comes back too. See desktop/preload.js.
      window.desktop?.show()
      if (data?.kind !== 'today') describe(notification).close()
      listeners.forEach((listener) => listener(data?.to ?? '#/check'))
    }
    notification.onclose = () => {
      // One with the same tag may have taken its place already.
      if (shown.get(tag) !== notification) return
      shown.delete(tag)
      if (data?.kind === 'today') changeDevice({ away: data.day })
    }
  },
  getNotifications: async ({ tag } = {}) =>
    [...shown.values()].filter((notification) => !tag || notification.tag === tag).map(describe),
}

export const notifier = async () => (platform() === 'desktop' ? page : navigator.serviceWorker.ready)

/** Calls back with the page to open, such as "#/check", when a notification is pressed while the app is open. */
export function onPressed(callback) {
  listeners.add(callback)
  // From src/sw.js.
  const onMessage = ({ data }) => data?.open && callback(data.open)
  navigator.serviceWorker?.addEventListener('message', onMessage)
  return () => {
    listeners.delete(callback)
    navigator.serviceWorker?.removeEventListener('message', onMessage)
  }
}
