// The times of a day that goals have. A goal keeps them as [{ start, end, weekdays }],
// see cleanTimes in data/model.js. Times are "06:00" texts, which sort and compare
// as they are.

import { weekdayOf } from './dates.js'
import { describeWeekdays, plural } from './text.js'

/** The time a goal has on one weekday, or null. */
export const timeOnWeekday = (goal, weekday) =>
  goal.times.find(({ weekdays }) => weekdays?.includes(weekday)) ?? goal.times.find(({ weekdays }) => !weekdays) ?? null

export const timeOn = (goal, day) => timeOnWeekday(goal, weekdayOf(day))

/** Goals in order of time. Those without a time come last, and equal ones stay in the order they were in. */
export const inOrderOfTime = (goals, timeFor = usualTime) =>
  goals
    .map((goal) => ({ goal, time: timeFor(goal) }))
    .sort((a, b) => compare(a.time?.start, b.time?.start) || compare(a.time?.end, b.time?.end))
    .map(({ goal }) => goal)

/** What is missing comes last: "~" sorts after every time. */
function compare(a, b) {
  const [left, right] = [a ?? '~', b ?? '~']
  return left < right ? -1 : left > right ? 1 : 0
}

/**
 * Every time of a goal with the weekdays it really has, or null for every day.
 * The usual time gives up the days that have one of their own.
 */
export function timesOf(goal) {
  const taken = goal.times.flatMap(({ weekdays }) => weekdays ?? [])
  if (!taken.length) return goal.times.map((time) => ({ ...time, weekdays: goal.weekdays }))
  const left = (goal.weekdays ?? [0, 1, 2, 3, 4, 5, 6]).filter((day) => !taken.includes(day))
  return goal.times.map((time) => ({ ...time, weekdays: time.weekdays ?? left }))
}

/** The time that stands for a goal where no day is meant, as in the list of the plan. */
export const usualTime = (goal) => goal.times[0] ?? null

/** "06:00", "06:00 to 07:00". */
export const sayTime = ({ start, end }) => (end ? `${start} to ${end}` : start)

const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))

/** How long a time with a finish takes: "1 hour", "7 hours 30 minutes". A finish before the start is on the next day. */
export function lengthOf({ start, end }) {
  const total = (minutesOf(end) - minutesOf(start) + 1440) % 1440
  const [hours, minutes] = [Math.floor(total / 60), total % 60]
  return [hours && plural(hours, 'hour'), minutes && plural(minutes, 'minute')].filter(Boolean).join(' ')
}

/** "at 06:00", "06:00 to 07:00, every Saturday at 09:00". Empty without a time. */
export function describeTimes({ times }) {
  const say = (time) => (time.end ? sayTime(time) : `at ${time.start}`)
  return times
    .map((time) => (time.weekdays ? `every ${describeWeekdays(time.weekdays)} ${say(time)}` : say(time)))
    .join(', ')
}

/**
 * Where the goals of today stand against the clock: a Map from goal id to "now",
 * "next" for the first ones still ahead, or "passed". Goals that are done or have
 * no time are not in it. `rows`: [{ goal, time, state }] in order of time.
 */
export function marksNow(rows, clock) {
  const open = rows.filter(({ time, state }) => time && state !== 'done')
  const next = open.find(({ time }) => time.start > clock)
  const marks = new Map()
  for (const { goal, time } of open) {
    if (time.start > clock) {
      if (time.start === next.time.start) marks.set(goal.id, 'next')
    } else {
      // Past midnight it belongs to the next day. Without a finish only its own minute is now.
      const isNow = time.start === clock || (time.end && (time.end < time.start || clock < time.end))
      marks.set(goal.id, isNow ? 'now' : 'passed')
    }
  }
  return marks
}
