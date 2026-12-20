// The shape of everything the app keeps. One JSON document, the same on disk,
// in memory and in the file made by Profile > Your data file. README.md describes it.

import { isTime } from '../lib/dates.js'

// 2 added `weekdays` and `movedFrom` to goals. A version 1 document reads as
// version 2 with both left empty. 3 added `changed`, which lets two devices be mixed.
// 4 added reminders: `remindAt` to goals, three times to the settings, and `reminders`.
// 5 put `times` in the place of `remindAt`, so a goal can also have a finish, and
// another time on some weekdays.
export const VERSION = 5

export const GENDERS = ['male', 'female']
export const WEEK_STARTS = ['monday', 'sunday']

/** The parts that are lists of things with an id. */
export const LISTS = ['goals', 'stories', 'reminders']

/**
 * When each thing last changed on any device, in milliseconds. Goals, stories and
 * reminders by id, progress by day and goal, profile and settings by field.
 * `deleted` holds the ids that are gone, so another device doesn't bring them back.
 * Things from before version 3 have no time here.
 */
export const emptyChanged = () => ({
  goals: {},
  stories: {},
  reminders: {},
  log: {},
  profile: {},
  settings: {},
  deleted: {},
})

/** When the app itself reminds: a time of day, or null for never. */
export const APP_TIMES = ['evening', 'morning', 'week']

export const emptyData = () => ({
  version: VERSION,
  profile: { name: '', photo: null, gender: null, birthdate: null, bio: '' },
  settings: { weekStart: 'monday', evening: '21:00', morning: null, week: null },
  goals: [],
  log: {},
  stories: [],
  reminders: [],
  photos: {},
  changed: emptyChanged(),
})

/** What an older version saved, with the parts it didn't have yet. */
export function upgrade(data) {
  const empty = emptyData()
  return {
    ...empty,
    ...data,
    version: VERSION,
    settings: { ...empty.settings, ...data.settings },
    goals: data.goals.map(({ remindAt, ...goal }) => ({ ...goal, times: goal.times ?? timesFrom(remindAt) })),
    changed: { ...empty.changed, ...data.changed },
  }
}

/** Before version 5 a goal had one time, `remindAt`, or null. */
export const timesFrom = (remindAt) => (isTime(remindAt) ? [{ start: remindAt, end: null, weekdays: null }] : [])

/** Short random id. Not crypto.randomUUID, which is missing on plain http pages. */
export function createId() {
  const bytes = crypto.getRandomValues(new Uint8Array(9))
  return Array.from(bytes, (byte) => byte.toString(36).padStart(2, '0')).join('')
}

/**
 * `weekdays`: for a daily goal that repeats, the days of the week it counts on
 * (0 is Sunday), or null for every day. `movedFrom`: the date a one-day goal
 * was first set for, once it has been moved. It can be moved only once.
 * `times`: for a daily goal, when it starts and, if known, finishes. It reminds
 * at the start. See cleanTimes.
 */
export function createGoal({
  aim,
  period,
  number,
  unit = '',
  details = '',
  repeats = true,
  weekdays = null,
  times = [],
  startsOn,
}) {
  const days = period === 'day' && repeats ? cleanWeekdays(weekdays) : null
  return {
    id: createId(),
    aim,
    period,
    numbers: [{ from: startsOn, value: number }],
    unit,
    details,
    repeats,
    weekdays: days,
    times: cleanTimes(times, { period, repeats, weekdays: days }),
    startsOn,
    movedFrom: null,
    stoppedOn: null,
  }
}

/** The user's own reminder: a text, a time of day, and weekdays the way goals have them. */
export const createReminder = ({ id = createId(), text, at, weekdays = null }) => ({
  id,
  text,
  at,
  weekdays: cleanWeekdays(weekdays),
})

/** Weekdays as stored: sorted, each once, or null when there are none or all seven. */
export function cleanWeekdays(weekdays) {
  if (!Array.isArray(weekdays)) return null
  const days = [...new Set(weekdays)].filter((day) => Number.isInteger(day) && day >= 0 && day <= 6).sort()
  return days.length === 0 || days.length === 7 ? null : days
}

/**
 * The times of a goal as stored: [{ start, end, weekdays }]. First the usual one,
 * with `weekdays` null, then those that take its place on some weekdays. A
 * weekday has one time at most. `end` is null when nobody said when it ends, and
 * an `end` before the start is on the next day. Empty for goals without a time.
 */
export function cleanTimes(times, { period, repeats, weekdays }) {
  if (period !== 'day' || !Array.isArray(times)) return []
  const sound = times
    .filter((time) => isTime(time?.start))
    .map(({ start, end, weekdays: days }) => ({ start, end: isTime(end) && end !== start ? end : null, weekdays: days }))
  const usual = sound.find((time) => time.weekdays == null)
  const left = new Set(repeats ? (weekdays ?? [0, 1, 2, 3, 4, 5, 6]) : [])
  const others = sound
    .filter((time) => Array.isArray(time.weekdays))
    .map((time) => ({ ...time, weekdays: [...new Set(time.weekdays)].filter((day) => left.delete(day)).sort() }))
    .filter((time) => time.weekdays.length > 0)
  // When every day has a time of its own, the usual one would never come.
  if (others.length && !left.size) return others.length > 1 ? others : [{ ...others[0], weekdays: null }]
  return [...(usual ? [{ ...usual, weekdays: null }] : []), ...others]
}

/** A goal that counts on one date only: a daily goal that does not repeat. */
export const isOneDate = (goal) => goal.period === 'day' && !goal.repeats
