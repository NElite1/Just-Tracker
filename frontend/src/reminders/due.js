// Which reminders a day has, and which of them should ring now. Nothing in here
// knows about browsers, so a native app can ask for the coming days the same way.

import { addDays, momentOf, rangeOf, toKey, weekdayOf } from '../lib/dates.js'
import { dayAimsOn, progressOf } from '../lib/progress.js'

const MINUTE = 60_000
// A laptop that was asleep at the time may still ring this late. After that the
// moment has passed, and a reminder would only confuse.
const LATE = 15 * MINUTE

const dayRange = (day) => ({ start: day, end: day })
const withProgress = (goal, day, log) => ({ goal, ...progressOf(goal, dayRange(day), log, day) })

/**
 * Every reminder of one day, in order of time: { key, kind, at, moment, until,
 * goal or reminder }. `kind` is goal, own, morning, evening or week. The key
 * holds the time, so a reminder that was moved to later the same day rings again.
 */
export function remindersOn(day, data) {
  const { goals, log, reminders, settings, changed } = data
  const midnight = momentOf(addDays(day, 1), '00:00')
  const list = []

  const add = (kind, at, { until, setAt = 0, ...item }) => {
    const moment = momentOf(day, at)
    // Set when that time was already over: it starts the next day.
    if (setAt > moment.getTime()) return
    const late = new Date(Math.min(moment.getTime() + LATE, midnight))
    const id = item.goal?.id ?? item.reminder?.id ?? ''
    list.push({ key: `${kind}:${id}:${at}`, kind, at, moment, until: until > late ? until : late, ...item })
  }

  for (const goal of dayAimsOn(day, goals, log)) {
    if (goal.remindAt) add('goal', goal.remindAt, { goal, setAt: changed.goals[goal.id] })
  }
  for (const reminder of reminders) {
    if (reminder.weekdays && !reminder.weekdays.includes(weekdayOf(day))) continue
    add('own', reminder.at, { reminder, setAt: changed.reminders[reminder.id] })
  }
  const { morning, evening, week, weekStart } = settings
  if (morning) add('morning', morning, { until: momentOf(day, '12:00'), setAt: changed.settings.morning })
  if (evening) add('evening', evening, { until: midnight, setAt: changed.settings.evening })
  if (week && rangeOf('week', day, weekStart).end === day) {
    add('week', week, { until: midnight, setAt: changed.settings.week })
  }
  return list.sort((a, b) => a.moment - b.moment)
}

/** Nothing left to remind of: the goal is done, or every goal of the day is. */
function isSettled({ kind, goal }, day, data) {
  const isDone = (item) => withProgress(item, day, data.log).state === 'done'
  if (kind === 'goal') return isDone(goal)
  const aims = kind === 'morning' || kind === 'evening' ? dayAimsOn(day, data.goals, data.log) : []
  // An empty day is worth a word in the morning, when it can still be planned.
  if (kind === 'morning') return aims.length > 0 && aims.every(isDone)
  if (kind === 'evening') return aims.every(isDone)
  return kind === 'week' && !data.goals.some((item) => ['day', 'week'].includes(item.period))
}

/**
 * The reminders whose time has come. `rung`: the keys that were dealt with
 * today. One that is `settled` should not ring, also not when the goal is
 * opened again a moment later.
 */
export function dueNow(now, data, rung = []) {
  const day = toKey(now)
  return remindersOn(day, data)
    .filter(({ key, moment, until }) => moment <= now && now < until && !rung.includes(key))
    .map((reminder) => ({ ...reminder, settled: isSettled(reminder, day, data) }))
}

/** The keys of today's reminders whose time is over, for a device that only starts to notify now. */
export const keysBefore = (now, data) =>
  remindersOn(toKey(now), data)
    .filter(({ moment }) => moment <= now)
    .map(({ key }) => key)

/**
 * How long to wait before looking again, in milliseconds. Never more than a
 * minute: a timer stands still while a laptop sleeps, so a long one would come late.
 */
export function waitFrom(now, data) {
  const next = remindersOn(toKey(now), data).find(({ moment }) => moment > now)
  return next ? Math.min(MINUTE, next.moment - now) : MINUTE
}

// Without a time a goal comes after all that have one.
const timeOf = ({ goal }) => goal.remindAt ?? '99'

/**
 * The daily goals of a day with how far each has come, the ones with a time
 * first. The same order on the Today notification and on the check page.
 */
export const aimsInOrder = (day, data) =>
  dayAimsOn(day, data.goals, data.log)
    .map((goal) => withProgress(goal, day, data.log))
    .sort((a, b) => (timeOf(a) < timeOf(b) ? -1 : timeOf(a) > timeOf(b) ? 1 : 0))

/** One daily goal with how far it has come, or null when it doesn't count on that day. */
export const aimOn = (day, goalId, data) => aimsInOrder(day, data).find(({ goal }) => goal.id === goalId) ?? null
