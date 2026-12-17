import { useStore } from '../../data/useStore.js'
import { rangeOf } from '../../lib/dates.js'
import { appliesTo, progressOf } from '../../lib/progress.js'
import { aimsInOrder } from '../../reminders/due.js'

/** Today's goals, the ones with a time first, and the goals of this week. */
export function useCheck() {
  const { data, today } = useStore()
  const week = rangeOf('week', today, data.settings.weekStart)
  const group = (range, rows) => ({ range, rows, done: rows.filter(({ state }) => state === 'done').length })
  return {
    day: group({ start: today, end: today }, aimsInOrder(today, data)),
    week: group(
      week,
      data.goals
        .filter((goal) => goal.period === 'week' && appliesTo(goal, week, data.log))
        .map((goal) => ({ goal, ...progressOf(goal, week, data.log, today) })),
    ),
  }
}
