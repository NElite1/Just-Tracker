import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, formatFullDay, fromKey, rangeOf, weekdayName } from '../../lib/dates.js'
import { dayScore } from '../../lib/progress.js'
import { describeScore } from './describeScore.js'
import './week-strip.css'

/**
 * The seven days around the picked one, large enough for a thumb. Each fills
 * from below as its goals get done. A cell of the year grid is too small to tap
 * on a phone, and yesterday is the day people come back to most.
 */
export function WeekStrip({ day, today, first, goals, log, weekStart, onPickDay }) {
  const week = rangeOf('week', day, weekStart)
  const days = Array.from({ length: 7 }, (_, index) => addDays(week.start, index))
  const before = addDays(day, -7) < first ? first : addDays(day, -7)
  const after = addDays(day, 7)

  return (
    <div className="week-strip" role="group" aria-label="Pick a day">
      <button
        type="button"
        className="icon-button"
        aria-label="Week before"
        disabled={!first || week.start <= first}
        onClick={() => onPickDay(before)}
      >
        <ChevronLeft size={18} />
      </button>
      <ol>
        {days.map((key) => {
          const ahead = key > today
          const score = ahead ? null : dayScore(key, goals, log)
          return (
            <li key={key}>
              <button
                type="button"
                className="week-tile"
                disabled={ahead}
                data-full={score?.level === 10 || undefined}
                aria-current={key === today ? 'date' : undefined}
                aria-pressed={ahead ? undefined : key === day}
                aria-label={ahead ? formatFullDay(key) : `${formatFullDay(key)}, ${describeScore(score)}`}
                onClick={() => onPickDay(key)}
              >
                <span className="week-tile-fill" style={{ '--share': score?.share ?? 0 }} />
                <span className="week-tile-name">{weekdayName(key)}</span>
                <span className="week-tile-day">{fromKey(key).getDate()}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <button
        type="button"
        className="icon-button"
        aria-label="Week after"
        disabled={week.end >= today}
        onClick={() => onPickDay(after > today ? today : after)}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
