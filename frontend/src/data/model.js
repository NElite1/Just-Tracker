// The shape of everything the app keeps. One JSON document, the same on disk,
// in memory and in the file made by Profile > Your data file. README.md describes it.

// 2 added `weekdays` and `movedFrom` to goals. A version 1 document reads as
// version 2 with both left empty. 3 added `changed`, which lets two devices be mixed.
// 4 added reminders: `remindAt` to goals, three times to the settings, and `reminders`.
export const VERSION = 4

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
    goals: data.goals.map((goal) => ({ ...goal, remindAt: goal.remindAt ?? null })),
    changed: { ...empty.changed, ...data.changed },
  }
}

/** Short random id. Not crypto.randomUUID, which is missing on plain http pages. */
export function createId() {
  const bytes = crypto.getRandomValues(new Uint8Array(9))
  return Array.from(bytes, (byte) => byte.toString(36).padStart(2, '0')).join('')
}

/**
 * `weekdays`: for a daily goal that repeats, the days of the week it counts on
 * (0 is Sunday), or null for every day. `movedFrom`: the date a one-day goal
 * was first set for, once it has been moved. It can be moved only once.
 * `remindAt`: for a daily goal, the time of day it reminds at, or null.
 */
export function createGoal({
  aim,
  period,
  number,
  unit = '',
  details = '',
  repeats = true,
  weekdays = null,
  remindAt = null,
  startsOn,
}) {
  return {
    id: createId(),
    aim,
    period,
    numbers: [{ from: startsOn, value: number }],
    unit,
    details,
    repeats,
    weekdays: period === 'day' && repeats ? cleanWeekdays(weekdays) : null,
    remindAt: period === 'day' ? remindAt : null,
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

/** A goal that counts on one date only: a daily goal that does not repeat. */
export const isOneDate = (goal) => goal.period === 'day' && !goal.repeats
