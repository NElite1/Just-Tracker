import { formatDate, nameOfRange, PERIODS, rangeOf } from '../../lib/dates.js'
import { isPast, progressOf } from '../../lib/progress.js'

const GROUP_NAMES = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly', past: 'Past' }

/** Goals in the order they are shown: by period, with finished and stopped ones last. */
export function groupGoals(goals, today, weekStart) {
  const groups = [...PERIODS, 'past'].map((key) => ({ key, name: GROUP_NAMES[key], goals: [] }))
  for (const goal of goals) {
    const key = isPast(goal, today, weekStart) ? 'past' : goal.period
    groups.find((group) => group.key === key).goals.push(goal)
  }
  return groups.filter((group) => group.goals.length > 0)
}

/** How a past goal ended: "stopped on 14 December 2026", "reached, November 2026". */
export function describeEnd(goal, log, today, weekStart) {
  if (goal.stoppedOn) return `stopped on ${formatDate(goal.stoppedOn)}`
  const range = rangeOf(goal.period, goal.startsOn, weekStart)
  const result = progressOf(goal, range, log, today).state === 'done' ? 'reached' : 'missed'
  const when = goal.period === 'day' ? formatDate(range.start) : nameOfRange(goal.period, range, today)
  return `${result}, ${when.replace('Week of', 'week of')}`
}
