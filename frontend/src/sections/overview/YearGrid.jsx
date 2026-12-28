import { ChevronLeft, ChevronRight, Columns3, Grid3x3, ImageDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, formatFullDay, formatMonth, monthName, monthsFrom, weekdayName } from '../../lib/dates.js'
import { useStore } from '../../data/useStore.js'
import { dayScore } from '../../lib/progress.js'
import { saveFile } from '../../lib/saveFile.js'
import { formatNumber, plural } from '../../lib/text.js'
import { usePreference } from '../../shell/usePreference.js'
import { Segmented } from '../../ui/Segmented.jsx'
import { useToast } from '../../ui/useToast.js'
import { describeScore } from './describeScore.js'
import { drawYear } from './yearPicture.js'
import './year-grid.css'

const MOVES = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }

const LAYOUTS = [
  { value: 'split', label: 'Split by month', Icon: Columns3 },
  { value: 'collapsed', label: 'Collapsed', Icon: Grid3x3 },
]
const LAYOUT_NAMES = LAYOUTS.map(({ value }) => value)

const monthAndYear = ({ month, year }) => `${monthName(month)} ${year}`

/**
 * A whole year or the last twelve months (then `year` is null), one cell per
 * day, greener the more of that day's goals are done. It is also the day picker:
 * choosing a cell shows that day's goals. Split leaves a gap between months,
 * collapsed is one strip of weeks. Only the styles tell them apart.
 */
export function YearGrid({
  year,
  span,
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
  onPickRecent,
}) {
  const { demo } = useStore()
  const toast = useToast()
  const grid = useRef(null)
  const [tip, setTip] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [layout, setLayout] = usePreference('year-layout', LAYOUT_NAMES)
  const { start, end } = span

  const months = useMemo(
    () => monthsFrom(Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1, weekStart),
    [start, weekStart],
  )
  const halves = [months.slice(0, 6), months.slice(6)]
  // How many week columns the strip has, whole and as two halves under each other.
  const columnsOf = (some) => some.at(-1).before + some.at(-1).weeks - some[0].before
  const columns = { '--columns': columnsOf(months), '--half-columns': Math.max(...halves.map(columnsOf)) }

  const weekdays = useMemo(() => {
    // 5 January 2026 is a Monday, 4 January a Sunday.
    const sample = weekStart === 'sunday' ? '2026-01-04' : '2026-01-05'
    return [0, 2, 4, 6].map((row) => ({ row: row + 1, name: weekdayName(addDays(sample, row)) }))
  }, [weekStart])

  const scores = useMemo(() => {
    const found = new Map()
    const last = today < end ? today : end
    for (let key = start; key <= last; key = addDays(key, 1)) found.set(key, dayScore(key, goals, log))
    return found
  }, [start, end, today, goals, log])

  // The picked day's cell answers with a small jump when it turns greener.
  const before = useRef({ day: null, level: null })
  useEffect(() => {
    const level = scores.get(day)?.level ?? null
    const last = before.current
    before.current = { day, level }
    if (last.day !== day || last.level === null || level <= last.level) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    grid.current
      .querySelector(`[data-day="${day}"]`)
      ?.animate?.([{ scale: 1 }, { scale: 1.7 }, { scale: 1 }], {
        duration: 520,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      })
  }, [scores, day])

  // One stop for the Tab key; arrows move from there.
  const inSpan = (key) => key >= start && key <= end
  const tabStop = [cursor, day, today].find((key) => key && inSpan(key)) ?? end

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
    else if (event.key === 'Home') to = start
    else if (event.key === 'End') to = today
    else return
    event.preventDefault()
    if (!inSpan(to)) to = event.key === 'End' ? end : from
    if (to > today) to = today
    grid.current.querySelector(`[data-day="${to}"]`)?.focus()
  }

  const score = tip && scores.get(tip.day)
  const levels = [...scores.values()].map(({ level }) => level)
  const active = levels.filter((level) => level > 0).length
  const full = levels.filter((level) => level === 10).length
  const dates = `${monthAndYear(months[0])} to ${monthAndYear(months[11])}`
  const isOff = (key) => key > today || !first || key < first

  const savePicture = async () => {
    const fullDays = full > 0 ? `, ${formatNumber(full)} with every goal done` : ''
    try {
      const picture = await drawYear({
        title: year ? String(year) : dates,
        sum: `${plural(active, 'active day')}${fullDays}`,
        months,
        layout,
        weekdays,
        levelOf: (key) => scores.get(key)?.level || (isOff(key) ? null : 0),
        demo,
      })
      const name = `just-tracker-${year ?? `${start.slice(0, 7)}-to-${end.slice(0, 7)}`}.png`
      await saveFile(new File([picture], name, { type: 'image/png' }), 'My year in Just-Tracker')
    } catch (error) {
      console.warn(error)
      toast({ text: 'The picture could not be made in this browser.' })
    }
  }

  return (
    <section className="year panel" aria-labelledby="year-number">
      <header className="year-head">
        <h2 id="year-number" className="year-number" data-words={year === null || undefined}>
          {year ?? 'Last 12 months'}
        </h2>
        <div className="year-steps">
          <button
            type="button"
            className="icon-button"
            aria-label={year ? 'Year before' : `The year ${thisYear}`}
            disabled={year !== null && year <= firstYear}
            onClick={() => onPickYear(year ? year - 1 : thisYear)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={year < thisYear && year ? 'Year after' : 'Last 12 months'}
            title={year === thisYear ? 'Last 12 months' : undefined}
            disabled={year === null}
            onClick={() => (year < thisYear ? onPickYear(year + 1) : onPickRecent())}
          >
            <ChevronRight size={20} />
          </button>
        </div>
        {!year && (
          <p className="year-dates">{dates}</p>
        )}
        {active > 0 && (
          <p className="year-sum">
            <b>{plural(active, 'active day')}</b>
            {full > 0 && <span>, {formatNumber(full)} with every goal done</span>}
          </p>
        )}
        <div className="year-side">
          <p className="year-scale">
            <span>0%</span>
            {[0, 1, 4, 7, 10].map((level) => (
              <span key={level} className="cell" data-level={level} aria-hidden="true" />
            ))}
            <span>100%</span>
          </p>
          <div className="year-tools">
            <button
              type="button"
              className="icon-button"
              aria-label="Save as picture"
              title="Save as picture"
              disabled={active === 0}
              onClick={savePicture}
            >
              <ImageDown size={18} />
            </button>
            <Segmented
              compact
              legend="Layout of the year"
              name="year-layout"
              options={LAYOUTS}
              value={layout}
              onChange={setLayout}
            />
          </div>
        </div>
      </header>

      <div
        ref={grid}
        className="year-grid"
        data-layout={layout}
        style={columns}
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
        {halves.map((some, half) => (
          <div key={half} className="year-half" style={{ '--from': some[0].before }}>
            <div className="weekdays" aria-hidden="true">
              {weekdays.map(({ row, name }) => (
                <span key={name} style={{ '--row': row }}>
                  {name}
                </span>
              ))}
            </div>
            {some.map(({ month, before, weeks, days }) => (
              <div
                key={month}
                className="month"
                role="group"
                aria-label={formatMonth(days[0].key)}
                style={{ '--before': before, '--weeks': weeks }}
              >
                <p className="month-name" aria-hidden="true">
                  {monthName(month)}
                </p>
                <div className="month-days">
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
                        data-off={isOff(key) || undefined}
                        disabled={ahead}
                        tabIndex={key === tabStop ? 0 : -1}
                        aria-label={ahead ? formatFullDay(key) : `${formatFullDay(key)}, ${describeScore(found)}`}
                        aria-current={key === today ? 'date' : undefined}
                        aria-pressed={ahead ? undefined : key === day}
                        style={{ '--column': column, '--row': row }}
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
