// Rings what is due and keeps the Today notification and the number on the app's
// icon right. The open app calls this every minute and after each change, and
// the service worker when a notification is pressed or the browser wakes it.

import { toKey } from '../lib/dates.js'
import { changeDevice, readDevice } from './device.js'
import { aimOn, aimsInOrder, dueNow } from './due.js'
import { emptyDayMessage, goalMessage, ownMessage, todayMessage, weekMessage } from './messages.js'

const TODAY = 'today'
// A minimized window looks only once a minute, so this much later is still on time.
const ON_TIME = 2 * 60_000
export const goalTag = (goalId) => `goal-${goalId}`

const LOCK = 'just-tracker-reminders'
const PATIENCE = 3000

let queue = Promise.resolve()

/** Runs one thing at a time, also across windows and the service worker, so nothing rings twice. */
export async function oneAtATime(work) {
  if (!navigator.locks) {
    const turn = queue.then(work)
    queue = turn.catch(() => {})
    return turn
  }
  try {
    return await navigator.locks.request(LOCK, { signal: AbortSignal.timeout(PATIENCE) }, work)
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error
    // A phone can pause the app in the middle of its turn. A button that was
    // pressed must not wait until somebody opens the app again.
    return navigator.locks.request(LOCK, { steal: true }, work)
  }
}

/** Kept with a notification, to see later whether it has to change. */
const saysOf = ({ title, body, buttons }) => JSON.stringify([title, body, buttons])

/**
 * Shows a message, in place of an earlier one with the same tag. `loud` makes
 * the sound of the device; everything else only changes what is there.
 */
export const show = (registration, tag, message, { loud = false, ...data } = {}) =>
  registration.showNotification(message.title, {
    tag,
    body: message.body,
    actions: message.buttons,
    icon: 'icon-192.png',
    badge: 'badge-96.png',
    silent: !loud,
    renotify: loud,
    data: { ...data, says: saysOf(message) },
  })

/**
 * - `registration`: of the service worker, which shows the notifications
 * - `goalId`: the goal to mark on the Today notification, when one was just picked
 * - `pressed`: a button on the Today notification was pressed. Some systems take
 *   it away then, so it is shown again whatever else holds.
 * - `inView`: the user is looking at the app. What comes late makes no sound then.
 * Call it inside `oneAtATime`.
 */
export async function wakeNow({ registration, data, now = new Date(), goalId, pressed = false, inView = false }) {
  const device = await readDevice()
  if (!device.on || Notification.permission !== 'granted') return
  const day = toKey(now)
  const rung = device.rung.day === day ? device.rung.keys : []
  const due = dueNow(now, data, rung)
  // Noted before they are shown: better one too few than the same one again and again.
  if (due.length) await changeDevice({ rung: { day, keys: [...rung, ...due.map(({ key }) => key)] } })

  let check = null
  for (const { kind, goal, reminder, moment, settled } of due) {
    if (settled) continue
    const about = { kind, day, loud: !(inView && now - moment > ON_TIME) }
    if (kind === 'goal') {
      await show(registration, goalTag(goal.id), goalMessage(aimOn(day, goal.id, data)), { ...about, goalId: goal.id })
    } else if (kind === 'own') {
      await show(registration, `own-${reminder.id}`, ownMessage(reminder), about)
    } else if (kind === 'week') {
      const message = weekMessage(day, data)
      if (message) await show(registration, 'week', message, about)
    } else {
      check = about
    }
  }

  const shown = await registration.getNotifications()
  await refreshToday({ registration, data, day, device, goalId, pressed, check, shown })
  await closeDone(shown, data)
  await countOnIcon(aimsInOrder(day, data).filter(({ state }) => state !== 'done').length)
}

/** `check`: the morning plan or the evening check is due, which is this same notification with a sound. */
async function refreshToday({ registration, data, day, device, goalId, pressed, check, shown }) {
  const old = shown.find(({ tag }) => tag === TODAY)
  const here = old?.data?.day === day ? old.data : null
  const aims = todayMessage(day, data, goalId ?? here?.goalId)
  const message = aims ?? (check || here?.to === '#/plan' ? emptyDayMessage() : null)

  const wanted = check || pressed || here || (device.keepToday && device.away !== day)
  if (!message || !wanted) return old?.close()
  if (check || pressed) await changeDevice({ away: null })
  if (!check && !pressed && here?.says === saysOf(message)) return

  const to = aims ? '#/check' : '#/plan'
  await show(registration, TODAY, message, { loud: Boolean(check?.loud), kind: TODAY, day, goalId: aims?.goalId, to })
}

/** A goal that was done in the app needs no reminder in the notifications any more. */
async function closeDone(shown, data) {
  for (const notification of shown) {
    const { kind, day, goalId } = notification.data ?? {}
    if (kind !== 'goal') continue
    const aim = aimOn(day, goalId, data)
    if (!aim || aim.state === 'done') notification.close()
  }
}

/** Phones and computers differ in what they show: a number, a dot or nothing. */
async function countOnIcon(count) {
  try {
    if (count) await navigator.setAppBadge?.(count)
    else await navigator.clearAppBadge?.()
  } catch {
    // Not allowed here. The number is only an extra.
  }
}

export const wake = (options) => oneAtATime(() => wakeNow(options))

/** Notifying was turned off: takes everything back that is still showing. */
export const quiet = (registration) =>
  oneAtATime(async () => {
    for (const notification of await registration.getNotifications()) notification.close()
    await countOnIcon(0)
  })
