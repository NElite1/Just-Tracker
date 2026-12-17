// What belongs to this device and not to the user's data: whether it notifies,
// and what it has shown already today. In a small database of its own, because
// the service worker can't read localStorage.

import { createStore, get, update } from 'idb-keyval'

let database = null
const store = () => (database ??= createStore('just-tracker-reminders', 'device'))

/**
 * `on`: notify on this device. `keepToday`: keep today's goals in notifications,
 * null until the user or the first switch-on decides. `rung`: which reminders
 * already rang, and on which day. `away`: the day the Today notification was
 * swiped away on.
 */
const NOTHING = { on: false, keepToday: null, rung: { day: null, keys: [] }, away: null }

export const readDevice = async () => ({ ...NOTHING, ...(await get('device', store())) })

export async function changeDevice(change) {
  let next
  await update('device', (now) => (next = { ...NOTHING, ...now, ...change }), store())
  return next
}
