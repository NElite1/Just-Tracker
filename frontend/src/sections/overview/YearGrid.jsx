import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, formatFullDay, formatMonth, monthGrid, monthName, weekdayName } from '../../lib/dates.js'
import { dayScore } from '../../lib/progress.js'
import { formatNumber, plural } from '../../lib/text.js'
import { describeScore } from './describeScore.js'
import './year-grid.css'

const MOVES = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }

/**
 * The whole year, one cell per day, greener the more of that day's goals are
 * done. It is also the day picker: choosing a cell shows that day's goals.
 */
export function YearGrid({
  year,
  firstYear,
  thisYear,
  first,
  day,
  today,
  goals,
  log,
  weekStart,
  onPickDay,
  onPickYear,
}) {
  const grid = useRef(null)
  const [tip, setTip] = useState(null)
  const [cursor, setCursor] = useState(null)

  const halves = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, month) => ({ month, ...monthGrid(year, month, weekStart) }))
    return [months.slice(0, 6), months.slice(6)]
  }, [year, weekStart])

  const weekdays = useMemo(() => {
    // 5 January 2026 is a Monday, 4 January a Sunday.
    const start = weekStart === 'sunday' ? '2026-01-04' : '2026-01-05'
    return [0, 2, 4, 6].map((row) => ({ row: row + 1, name: weekdayName(addDays(start, row)) }))
  }, [weekStart])

  const scores = useMemo(() => {
    const found = new Map()
    const last = today < `${year}-12-31` ? today : `${year}-12-31`
    for (let key = `${year}-01-01`; key <= last; key = addDays(key, 1)) found.set(key, dayScore(key, goals, log))
    return found
  }, [year, today, goals, log])

  // The picked day's cell answers with a small jump when it turns greener.
  const before = useRef({ day: null, level: 0 })
  useEffect(() => {
    const level = scores.get(day)?.level ?? 0
    const last = before.current
    before.current = { day, level }
    if (last.day !== day || level <= last.level) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    grid.current
      .querySelector(`[data-day="${day}"]`)
      ?.animate?.([{ scale: 1 }, { scale: 1.7 }, { scale: 1 }], {
        duration: 520,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      })
  }, [scores, day])

  // One stop for the Tab key; arrows move from there.
  const inYear = (key) => key?.startsWith(`${year}-`)
  const tabStop = [cursor, day, today].find(inYear) ?? `${year}-12-31`

  const cellOf = (event) => event.target.closest?.('[data-day]')
  const showTip = (event) => {
    const cell = cellOf(event)
    if (!cell) return
    const area = grid.current.getBoundingClientRect()
    const box = cell.getBoundingClientRect()
    setTip({
      day: cell.dataset.day,
      x: Math.min(area.width - 116, Math.max(116, box.left - area.left + box.width / 2)),
      y: box.top - area.top,
    })
  }

  const onKeyDown = (event) => {
    const from = cellOf(event)?.dataset.day
    if (!from) return
    let to
    if (event.key in MOVES) to = addDays(from, MOVES[event.key])
    else if (event.key === 'Home') to = `${year}-01-01`
    else if (event.key === 'End') to = today
    else return
    event.preventDefault()
    if (!inYear(to)) to = event.key === 'End' ? `${year}-12-31` : from
    if (to > today) to = today
    grid.current.querySelector(`[data-day="${to}"]`)?.focus()
  }

  const score = tip && scores.get(tip.day)
  const levels = [...scores.values()].map(({ level }) => level)
  const active = levels.filter((level) => level > 0).length
  const full = levels.filter((level) => level === 10).length

  return (
    <section className="year panel" aria-labelledby="year-number">
      <header className="year-head">
        <h2 id="year-number" className="year-number">
          {year}
        </h2>
        <div className="year-steps">
          <button
            type="button"
            className="icon-button"
            aria-label="Year before"
            disabled={year <= firstYear}
            onClick={() => onPickYear(year - 1)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Year after"
            disabled={year >= thisYear}
            onClick={() => onPickYear(year + 1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
        {active > 0 && (
          <p className="year-sum">
            <b>{plural(active, 'active day')}</b>
            {full > 0 && <span>, {formatNumber(full)} with every goal done</span>}
          </p>
        )}
        <p className="year-scale">
          <span>0%</span>
          {[0, 1, 4, 7, 10].map((level) => (
            <span key={level} className="cell" data-level={level} aria-hidden="true" />
          ))}
          <span>100%</span>
        </p>
      </header>

      <div
        ref={grid}
        className="year-grid"
        onClick={(event) => {
          const picked = cellOf(event)
          if (picked && !picked.disabled) onPickDay(picked.dataset.day)
        }}
        onPointerOver={showTip}
        onPointerLeave={() => setTip(null)}
        onFocus={(event) => {
          setCursor(cellOf(event)?.dataset.day ?? null)
          showTip(event)
        }}
        onBlur={() => setTip(null)}
        onKeyDown={onKeyDown}
      >
        {halves.map((months, half) => (
          <div key={half} className="year-half">
            <div className="weekdays" aria-hidden="true">
              {weekdays.map(({ row, name }) => (
                <span key={name} style={{ gridRow: row }}>
                  {name}
                </span>
              ))}
            </div>
            {months.map(({ month, weeks, days }) => (
              <div key={month} role="group" aria-label={formatMonth(days[0].key)}>
                <p className="month-name" aria-hidden="true">
                  {monthName(month)}
                </p>
                <div className="month-days" style={{ '--weeks': weeks }}>
                  {days.map(({ key, column, row }) => {
                    const ahead = key > today
                    const found = scores.get(key)
                    return (
                      <button
                        key={key}
                        type="button"
                        className="cell"
                        data-day={key}
                        data-level={found?.level ?? 0}
                        data-off={ahead || !first || key < first || undefined}
                        disabled={ahead}
                        tabIndex={key === tabStop ? 0 : -1}
                        aria-label={ahead ? formatFullDay(key) : `${formatFullDay(key)}, ${describeScore(found)}`}
                        aria-current={key === today ? 'date' : undefined}
                        aria-pressed={ahead ? undefined : key === day}
                        style={{ gridColumn: column, gridRow: row }}
                      />
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}

        {tip && (
          <div className="year-tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true">
            <strong>{formatFullDay(tip.day)}</strong>
            {score && <span>{describeScore(score)}</span>}
            {score?.total > 0 && score.others.length > 0 && <span>Also: {score.others.join(', ')}</span>}
          </div>
        )}
      </div>
    </section>
  )
}
