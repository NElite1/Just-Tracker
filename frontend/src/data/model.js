// The shape of everything the app keeps. One JSON document, the same on disk,
// in memory and in the file made by Profile > Your data file. README.md describes it.

// 2 added `weekdays` and `movedFrom` to goals. A version 1 document reads as
// version 2 with both left empty.
export const VERSION = 2

export const GENDERS = ['male', 'female']
export const WEEK_STARTS = ['monday', 'sunday']

export const emptyData = () => ({
  version: VERSION,
  profile: { name: '', photo: null, gender: null, birthdate: null, bio: '' },
  settings: { weekStart: 'monday' },
  goals: [],
  log: {},
  stories: [],
  photos: {},
})

/** Short random id. Not crypto.randomUUID, which is missing on plain http pages. */
export function createId() {
  const bytes = crypto.getRandomValues(new Uint8Array(9))
  return Array.from(bytes, (byte) => byte.toString(36).padStart(2, '0')).join('')
}

/**
 * `weekdays`: for a daily goal that repeats, the days of the week it counts on
 * (0 is Sunday), or null for every day. `movedFrom`: the date a one-day goal
 * was first set for, once it has been moved. It can be moved only once.
 */
export function createGoal({
  aim,
  period,
  number,
  unit = '',
  details = '',
  repeats = true,
  weekdays = null,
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
    startsOn,
    movedFrom: null,
    stoppedOn: null,
  }
}

/** Weekdays as stored: sorted, each once, or null when there are none or all seven. */
export function cleanWeekdays(weekdays) {
  if (!Array.isArray(weekdays)) return null
  const days = [...new Set(weekdays)].filter((day) => Number.isInteger(day) && day >= 0 && day <= 6).sort()
  return days.length === 0 || days.length === 7 ? null : days
}

/** A goal that counts on one date only: a daily goal that does not repeat. */
export const isOneDate = (goal) => goal.period === 'day' && !goal.repeats
