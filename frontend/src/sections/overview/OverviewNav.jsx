import { useMemo } from 'react'
import { useStore } from '../../data/useStore.js'
import { nameOfRange, PERIODS } from '../../lib/dates.js'
import { countDays } from '../../lib/progress.js'
import { plural } from '../../lib/text.js'
import { scrollToId } from '../../ui/scrollToId.js'
import { useOverview } from './useOverview.js'

export function OverviewNav() {
  const { data, today } = useStore()
  const { goals, log } = data
  const { year, recentSpan, firstYear, thisYear, pickYear, pickRecent, rowsFor } = useOverview()

  const years = useMemo(() => {
    const logs = {}
    for (const day in log) (logs[day.slice(0, 4)] ??= {})[day] = log[day]
    const list = []
    for (let item = thisYear; item >= firstYear; item -= 1) {
      list.push({ year: item, days: countDays(goals, logs[item] ?? {}).active })
    }
    return list
  }, [goals, log, firstYear, thisYear])

  const recentDays = useMemo(() => {
    const inside = Object.entries(log).filter(([day]) => day >= recentSpan.start && day <= recentSpan.end)
    return countDays(goals, Object.fromEntries(inside)).active
  }, [goals, log, recentSpan])

  return (
    <>
      {goals.length > 0 && (
        <>
          <h2 className="sidebar-title">Goals</h2>
          <ul className="sidebar-list">
            {PERIODS.map((period) => {
              const { range, rows, done } = rowsFor(period)
              return (
                <li key={period}>
                  <button
                    type="button"
                    className="sidebar-item"
                    data-period={period}
                    onClick={() => scrollToId(`goals-${period}`)}
                  >
                    <span className="period-mark" aria-hidden="true" />
                    <span className="sidebar-item-name">{nameOfRange(period, range, today)}</span>
                    <span className="sidebar-count">{rows.length > 0 && `${done} of ${rows.length}`}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      <h2 className="sidebar-title">Years</h2>
      <ul className="sidebar-list">
        <li>
          <button
            type="button"
            className="sidebar-item"
            aria-current={year === null ? 'true' : undefined}
            onClick={pickRecent}
          >
            <span className="sidebar-item-name">Last 12 months</span>
            <span className="sidebar-count" title="Days with something done">
              {recentDays > 0 && plural(recentDays, 'day')}
            </span>
          </button>
        </li>
        {years.map((item) => (
          <li key={item.year}>
            <button
              type="button"
              className="sidebar-item"
              aria-current={item.year === year ? 'true' : undefined}
              onClick={() => pickYear(item.year)}
            >
              <span className="sidebar-item-name">{item.year}</span>
              <span className="sidebar-count" title="Days with something done">
                {item.days > 0 && plural(item.days, 'day')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
