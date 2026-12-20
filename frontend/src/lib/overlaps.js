// Which goals ask for the same hours. Only goals with a start and a finish are
// compared: nobody said how long the others take.

import { addDays, weekdayOf } from './dates.js'
import { appliesTo } from './progress.js'
import { timeOn } from './times.js'

const DAY = 24 * 60
const minutesOf = (time) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

/** The time a goal has on a day as minutes from the midnight that day starts with, or null. */
function spanOn(goal, day, offset = 0) {
  if (!appliesTo(goal, { start: day, end: day }, {})) return null
  const time = timeOn(goal, day)
  if (!time?.end) return null
  const start = minutesOf(time.start)
  const end = minutesOf(time.end)
  return { time, start: offset + start, end: offset + (end > start ? end : end + DAY) }
}

/** The days to look at: the one date of either goal, or a week from when both have started. */
function daysToCompare(goal, other, today) {
  if (!goal.repeats) return [goal.startsOn]
  // The night before and the one after can reach into that date.
  if (!other.repeats) return [-1, 0, 1].map((step) => addDays(other.startsOn, step))
  const from = [today, goal.startsOn, other.startsOn].sort().at(-1)
  return Array.from({ length: 7 }, (_, step) => addDays(from, step))
}

/**
 * The `others` that run at the same time as `goal`: [{ goal, time, weekdays }],
 * with the time of the other goal and the weekdays on which that time is hit.
 * All of them are daily goals that are not over.
 */
export function overlapsOf(goal, others, today) {
  const found = new Map()
  for (const other of others) {
    for (const day of daysToCompare(goal, other, today)) {
      const mine = spanOn(goal, day)
      if (!mine) continue
      for (const step of [-1, 0, 1]) {
        const theirDay = addDays(day, step)
        const theirs = spanOn(other, theirDay, step * DAY)
        if (!theirs || theirs.start >= mine.end || mine.start >= theirs.end) continue
        const hit = found.get(theirs.time) ?? { goal: other, time: theirs.time, weekdays: [] }
        const weekday = weekdayOf(theirDay)
        if (!hit.weekdays.includes(weekday)) hit.weekdays.push(weekday)
        found.set(theirs.time, hit)
      }
    }
  }
  return [...found.values()]
}
