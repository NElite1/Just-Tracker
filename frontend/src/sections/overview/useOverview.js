import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { isKey, rangeOf } from '../../lib/dates.js'
import { appliesTo, dayAimsOn, firstDay, progressOf } from '../../lib/progress.js'
import { timeOn } from '../../lib/times.js'

/**
 * The picked day and the shown year. Both live in the address, so the page and
 * its sidebar always agree: #/?day=2026-12-13 or #/?year=2025.
 */
export function useOverview() {
  const { data, today } = useStore()
  const { goals, log, settings } = data
  const [params, setParams] = useSearchParams()

  const asked = params.get('day')
  const day = isKey(asked) && asked < today ? asked : today

  const thisYear = Number(today.slice(0, 4))
  const first = useMemo(() => firstDay(goals, log), [goals, log])
  const firstYear = first ? Math.min(thisYear, Number(first.slice(0, 4))) : thisYear
  const askedYear = Number(params.get('year'))
  const year = askedYear >= firstYear && askedYear <= thisYear ? askedYear : Number(day.slice(0, 4))

  const pickDay = (next) => setParams(next === today ? {} : { day: next }, { replace: true })
  const pickYear = (next) =>
    setParams(
      { ...(day !== today && { day }), ...(next !== Number(day.slice(0, 4)) && { year: next }) },
      { replace: true },
    )

  /** The goals of one period around the picked day, with how far each has come. Only those of a day have a time. */
  const rowsFor = (period) => {
    const range = rangeOf(period, day, settings.weekStart)
    const isDay = period === 'day'
    const found = isDay
      ? dayAimsOn(day, goals, log)
      : goals.filter((goal) => goal.period === period && appliesTo(goal, range, log))
    const rows = found.map((goal) => ({
      goal,
      time: isDay ? timeOn(goal, day) : null,
      ...progressOf(goal, range, log, today),
    }))
    return { range, rows, done: rows.filter((row) => row.state === 'done').length }
  }

  return { day, year, first, firstYear, thisYear, pickDay, pickYear, rowsFor }
}
