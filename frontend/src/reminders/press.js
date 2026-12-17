// What the buttons on a notification do. This runs in the service worker, so
// they also work while the app is closed.

import { update } from '../data/reducer.js'
import { formatDay, toKey } from '../lib/dates.js'
import { isSimple, stepFor } from '../lib/progress.js'
import { aimOn, aimsInOrder } from './due.js'
import { goalMessage, lateMessage, nextOpen } from './messages.js'
import { goalTag, oneAtATime, show, wakeNow } from './wake.js'

/**
 * `notification`: the one that was pressed. `action`: "log" for Done or +1,
 * "next" to mark the next goal on the Today notification.
 */
export const press = ({ registration, storage, notification, action, now = new Date() }) =>
  oneAtATime(async () => {
    const { kind, day, goalId } = notification.data
    const today = toKey(now)
    const isTodayList = kind === 'today'
    let data = await storage.load()

    // Still the list of an earlier day: bring it to today and log nothing, or
    // it would count for a day the user is not looking at.
    if (isTodayList && day !== today) return wakeNow({ registration, data, now, pressed: true })
    if (action === 'next') {
      const next = nextOpen(aimsInOrder(day, data), goalId)
      return wakeNow({ registration, data, now, goalId: next, pressed: true })
    }

    const aim = aimOn(day, goalId, data)
    if (aim && aim.state !== 'done') {
      const by = isSimple(aim.goal, aim.number) ? 1 : stepFor(aim.number)
      data = update(data, { type: 'log/add', day, goalId, by, at: now.getTime() })
      await storage.save(data)
    }
    if (!isTodayList) await answer({ registration, notification, data, today })
    return wakeNow({ registration, data, now, goalId: isTodayList ? goalId : undefined, pressed: isTodayList })
  })

/** A reminder of one goal was pressed: it shows the new count, and goes once the goal is done. */
async function answer({ registration, notification, data, today }) {
  const { kind, day, goalId } = notification.data
  const aim = aimOn(day, goalId, data)
  if (!aim) return notification.close()
  // Pressed after midnight: it counts for the day it was about, and says so.
  if (day !== today) {
    return show(registration, goalTag(goalId), lateMessage(aim.goal, formatDay(day, today)), { kind: 'late', day })
  }
  if (aim.state === 'done') return notification.close()
  return show(registration, goalTag(goalId), goalMessage(aim), { kind, day, goalId })
}
