// The shape of everything the app keeps. One JSON document, the same on disk,
// in memory and in the file made by Profile > Share. README.md describes it.

export const VERSION = 1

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

export function createGoal({ aim, period, number, unit = '', details = '', repeats = true, startsOn }) {
  return {
    id: createId(),
    aim,
    period,
    numbers: [{ from: startsOn, value: number }],
    unit,
    details,
    repeats,
    startsOn,
    stoppedOn: null,
  }
}
