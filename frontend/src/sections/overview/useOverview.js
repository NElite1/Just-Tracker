import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { isKey, lastTwelveMonths, rangeOf } from '../../lib/dates.js'
import { appliesTo, dayAimsOn, firstDay, progressOf } from '../../lib/progress.js'
import { timeOn } from '../../lib/times.js'
import { usePreference } from '../../shell/usePreference.js'

const SPANS = ['year', 'recent']

/**
 * The picked day and the shown year. Both live in the address, so the page and
 * its sidebar always agree: #/?day=2026-12-13 or #/?year=2025. Whether the last
 * twelve months are shown instead of a year is remembered on this device.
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
  const recentSpan = useMemo(() => lastTwelveMonths(today), [today])
  const [kept, keep] = usePreference('year-span', SPANS)
  const askedYear = Number(params.get('year'))
  const isYear = askedYear >= firstYear && askedYear <= thisYear
  // A picked day from before those months brings up its own year, unless they are asked for.
  const recent =
    params.get('year') === 'recent' || (kept === 'recent' && !isYear && day >= recentSpan.start)
  /** Null while the last twelve months are shown. */
  const year = recent ? null : isYear ? askedYear : Number(day.slice(0, 4))
  const span = recent ? recentSpan : { start: `${year}-01-01`, end: `${year}-12-31` }

  const pickDay = (next) => setParams(next === today ? {} : { day: next }, { replace: true })
  const show = (next) => setParams({ ...(day !== today && { day }), ...(next && { year: next }) }, { replace: true })
  const pickYear = (next) => {
    keep('year')
    show(next !== Number(day.slice(0, 4)) && next)
  }
  const pickRecent = () => {
    keep('recent')
    show(day < recentSpan.start && 'recent')
  }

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

  return { day, year, span, recentSpan, first, firstYear, thisYear, pickDay, pickYear, pickRecent, rowsFor }
}
