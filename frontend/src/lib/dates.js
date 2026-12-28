// A date is a plain local "YYYY-MM-DD" key everywhere in the app. Keys sort and
// compare as strings and never pass through UTC, so a day is always the day on
// the user's own clock.

export const PERIODS = ['day', 'week', 'month', 'year']

const parts = (key) => key.split('-').map(Number)

export function toKey(date) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function fromKey(key) {
  const [year, month, day] = parts(key)
  return new Date(year, month - 1, day)
}

/** True only for a real calendar day, so "2026-02-30" is refused. */
export function isKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toKey(fromKey(value)) === value
}

export const todayKey = () => toKey(new Date())

/** A time of day as it is stored: "09:05", always 24 hours. */
export const isTime = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

/** The moment a time of day comes on one date. An hour that the clock skips that day comes right after it. */
export function momentOf(key, time) {
  const [year, month, day] = parts(key)
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(year, month - 1, day, hours, minutes)
}

export function addDays(key, count) {
  const [year, month, day] = parts(key)
  return toKey(new Date(year, month - 1, day + count))
}

const daysBetween = (from, to) => Math.round((Date.UTC(...utcParts(to)) - Date.UTC(...utcParts(from))) / 86_400_000)
const utcParts = (key) => {
  const [year, month, day] = parts(key)
  return [year, month - 1, day]
}

/**
 * How far into a running period today is: { day: 5, days: 7, share: 0.71 } on
 * the Friday of a week that starts on Monday. Null for a single day, and for
 * periods that are over or still ahead.
 */
export function placeIn(range, today) {
  if (range.start === range.end || today < range.start || today > range.end) return null
  const day = daysBetween(range.start, today) + 1
  const days = daysBetween(range.start, range.end) + 1
  return { day, days, share: day / days }
}

/** The first and last day of the day, week, month or year that contains `key`. */
export function rangeOf(period, key, weekStart = 'monday') {
  const [year, month, day] = parts(key)
  if (period === 'week') {
    const firstWeekday = weekStart === 'sunday' ? 0 : 1
    const daysSinceStart = (new Date(year, month - 1, day).getDay() - firstWeekday + 7) % 7
    const start = addDays(key, -daysSinceStart)
    return { start, end: addDays(start, 6) }
  }
  if (period === 'month') {
    return { start: toKey(new Date(year, month - 1, 1)), end: toKey(new Date(year, month, 0)) }
  }
  if (period === 'year') {
    return { start: `${key.slice(0, 4)}-01-01`, end: `${key.slice(0, 4)}-12-31` }
  }
  return { start: key, end: key }
}

/**
 * One month laid out the GitHub way: weeks are columns, weekdays are rows.
 * Columns and rows count from 1, ready for CSS grid.
 */
export function monthGrid(year, month, weekStart = 'monday') {
  const firstWeekday = weekStart === 'sunday' ? 0 : 1
  const offset = (new Date(year, month, 1).getDay() - firstWeekday + 7) % 7
  const count = new Date(year, month + 1, 0).getDate()
  const days = Array.from({ length: count }, (_, index) => ({
    key: toKey(new Date(year, month, index + 1)),
    column: Math.floor((offset + index) / 7) + 1,
    row: ((offset + index) % 7) + 1,
  }))
  return { weeks: Math.ceil((offset + count) / 7), days }
}

/**
 * Twelve months from one on, each laid out by monthGrid. `before` is how many
 * week columns come ahead of a month when all of them stand in one strip, where
 * a month that starts inside a week shares that column with the month before it.
 */
export function monthsFrom(year, month, weekStart = 'monday') {
  let before = 0
  return Array.from({ length: 12 }, (_, index) => {
    const first = new Date(year, month + index, 1)
    const grid = monthGrid(first.getFullYear(), first.getMonth(), weekStart)
    const found = { year: first.getFullYear(), month: first.getMonth(), before, ...grid }
    before += grid.weeks - (grid.days.at(-1).row < 7 ? 1 : 0)
    return found
  })
}

/** This month and the eleven before it, as whole months. */
export function lastTwelveMonths(today) {
  const [year, month] = parts(today)
  return { start: toKey(new Date(year, month - 12, 1)), end: rangeOf('month', today).end }
}

// ---- Dates as words -------------------------------------------------------

const formatter = (options) => new Intl.DateTimeFormat('en-GB', options)
const dayWithWeekday = formatter({ weekday: 'long', day: 'numeric', month: 'long' })
const fullDay = formatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const plainDay = formatter({ day: 'numeric', month: 'long', year: 'numeric' })
const dayAndMonth = formatter({ day: 'numeric', month: 'long' })
const monthAndYear = formatter({ month: 'long', year: 'numeric' })
const longMonth = formatter({ month: 'long' })
const shortMonth = formatter({ month: 'short' })
const shortWeekday = formatter({ weekday: 'short' })
const longWeekday = formatter({ weekday: 'long' })

export const formatFullDay = (key) => fullDay.format(fromKey(key))
export const formatDate = (key) => plainDay.format(fromKey(key))
export const formatMonth = (key) => monthAndYear.format(fromKey(key))
export const monthName = (month) => shortMonth.format(new Date(2026, month, 1)).slice(0, 3)
/** "30 Dec": for places where the year is plain. */
export const formatShort = (key) => `${fromKey(key).getDate()} ${monthName(fromKey(key).getMonth())}`
/** "December" from a day or from "2026-12". */
export const monthLong = (key) => longMonth.format(fromKey(`${key.slice(0, 7)}-01`))
export const weekdayName = (key) => shortWeekday.format(fromKey(key))

// Weekdays as numbers, the way Date.getDay counts them: 0 is Sunday. 4 January
// 2026 was a Sunday, so day n after it has weekday n.
const sampleOf = (weekday) => new Date(2026, 0, 4 + weekday)
export const weekdayLong = (weekday) => longWeekday.format(sampleOf(weekday))
export const weekdayShort = (weekday) => shortWeekday.format(sampleOf(weekday))
export const weekdayOf = (key) => fromKey(key).getDay()

/** The seven weekdays in the order the user's week runs. */
export const weekdaysInOrder = (weekStart = 'monday') =>
  weekStart === 'sunday' ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0]

/** Leaves the year out while it is the current one. */
export function formatDay(key, today) {
  return (key.slice(0, 4) === today.slice(0, 4) ? dayWithWeekday : fullDay).format(fromKey(key))
}

/** "Today", "This week", "Week of 7 December", "November 2026", "2025"... */
export function nameOfRange(period, range, today) {
  const current = range.start <= today && today <= range.end
  if (period === 'day') {
    if (current) return 'Today'
    if (range.start === addDays(today, -1)) return 'Yesterday'
    return formatDay(range.start, today)
  }
  if (current) return `This ${period}`
  if (period === 'week') {
    const sameYear = range.start.slice(0, 4) === today.slice(0, 4)
    return `Week of ${(sameYear ? dayAndMonth : plainDay).format(fromKey(range.start))}`
  }
  return period === 'month' ? formatMonth(range.start) : range.start.slice(0, 4)
}

/** The dates a period covers: "Monday 14 December", "14 to 20 December", "December", "2026". */
export function datesOfRange(period, range) {
  if (period === 'day') return dayWithWeekday.format(fromKey(range.start))
  if (period === 'month') return monthLong(range.start)
  if (period === 'year') return range.start.slice(0, 4)
  const sameMonth = range.start.slice(0, 7) === range.end.slice(0, 7)
  const start = sameMonth ? String(fromKey(range.start).getDate()) : dayAndMonth.format(fromKey(range.start))
  return `${start} to ${dayAndMonth.format(fromKey(range.end))}`
}

/** Whole years lived on `today`, or null when the birthdate is unset or ahead of it. */
export function ageOn(birthdate, today) {
  if (!birthdate || birthdate > today) return null
  const years = Number(today.slice(0, 4)) - Number(birthdate.slice(0, 4))
  return today.slice(5) < birthdate.slice(5) ? years - 1 : years
}
