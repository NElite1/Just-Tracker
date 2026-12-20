import { formatDate, nameOfRange, PERIODS, rangeOf } from '../../lib/dates.js'
import { isOneDate } from '../../data/model.js'
import { isPast, progressOf } from '../../lib/progress.js'
import { inOrderOfTime } from '../../lib/times.js'

const GROUP_NAMES = {
  date: 'On a date',
  day: 'Daily',
  week: 'Weekly',
  month: 'Monthly',
  year: 'Yearly',
  past: 'Past',
}

/**
 * Goals in the order they are shown: aims set for one date first, soonest
 * first, then by period, with finished and stopped ones last. Within a day the
 * ones with a time come first, in its order.
 */
export function groupGoals(goals, today, weekStart) {
  const groups = ['date', ...PERIODS, 'past'].map((key) => ({ key, name: GROUP_NAMES[key], goals: [] }))
  for (const goal of inOrderOfTime(goals)) {
    let key = isOneDate(goal) ? 'date' : goal.period
    if (isPast(goal, today, weekStart)) key = 'past'
    groups.find((group) => group.key === key).goals.push(goal)
  }
  groups[0].goals.sort((a, b) => (a.startsOn < b.startsOn ? -1 : a.startsOn > b.startsOn ? 1 : 0))
  return groups.filter((group) => group.goals.length > 0)
}

/** The period to show for a goal: the current one, or its own if that is ahead or behind. */
export const rangeNow = (goal, today, weekStart) =>
  rangeOf(goal.period, !goal.repeats || goal.startsOn > today ? goal.startsOn : today, weekStart)

/** How far a past goal came in its own period. Null for a stopped one: it was neither reached nor missed. */
export const endOf = (goal, log, today, weekStart) =>
  goal.stoppedOn ? null : progressOf(goal, rangeOf(goal.period, goal.startsOn, weekStart), log, today)

/** The same in words: "stopped on 14 December 2026", "reached, November 2026". */
export function describeEnd(goal, log, today, weekStart) {
  if (goal.stoppedOn) return `stopped on ${formatDate(goal.stoppedOn)}`
  const range = rangeOf(goal.period, goal.startsOn, weekStart)
  const result = endOf(goal, log, today, weekStart).state === 'done' ? 'reached' : 'missed'
  const when = goal.period === 'day' ? formatDate(range.start) : nameOfRange(goal.period, range, today)
  return `${result}, ${when.replace('Week of', 'week of')}`
}
