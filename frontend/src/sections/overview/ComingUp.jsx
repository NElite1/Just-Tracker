import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { addDays, formatDate, formatFullDay, formatShort, weekdayName } from '../../lib/dates.js'
import { dayAimsOn, numberFor } from '../../lib/progress.js'
import { describeGoal, plural } from '../../lib/text.js'
import { timeOn } from '../../lib/times.js'
import { usePreference } from '../../shell/usePreference.js'
import { TimeSpan } from '../../ui/TimeSpan.jsx'
import './coming-up.css'

const DAYS_AHEAD = 7
const DAYS_FIRST = 3
const SHOWN = ['first', 'all']
// A later day with more aims than this starts as one line.
const AIMS_UNFOLDED = 3

/**
 * All daily aims of the next week, so tomorrow's plan is seen today. The nearest
 * days show first and the rest on demand. Every day has the same row.
 */
export function ComingUp() {
  const { data, today } = useStore()
  const [shown, setShown] = usePreference('coming-up', SHOWN)
  const listId = useId()
  const days = []
  for (let step = 1; step <= DAYS_AHEAD; step += 1) {
    const day = addDays(today, step)
    const aims = dayAimsOn(day, data.goals, data.log)
    if (aims.length) days.push({ day, aims })
  }
  if (days.length === 0) return null

  // A button that brings only one more day would take as much room as that day.
  const more = days.length - DAYS_FIRST
  const canFold = more > 1
  const all = shown === 'all'

  return (
    <section className="coming-up panel" aria-labelledby="coming-up-title">
      <h2 id="coming-up-title">Coming up</h2>
      <ol id={listId}>
        {(canFold && !all ? days.slice(0, DAYS_FIRST) : days).map(({ day, aims }) => (
          <AheadDay key={day} day={day} aims={aims} isTomorrow={day === addDays(today, 1)} />
        ))}
      </ol>
      {canFold && (
        <button
          type="button"
          className="button button-quiet ahead-more"
          aria-expanded={all}
          aria-controls={listId}
          onClick={() => setShown(all ? 'first' : 'all')}
        >
          <ChevronDown size={16} aria-hidden="true" />
          {all ? 'Show fewer days' : `Show ${plural(more, 'more day', 'more days')}`}
        </button>
      )}
    </section>
  )
}

/** One day. With many aims it folds into a line that says how many and which. */
function AheadDay({ day, aims, isTomorrow }) {
  const folds = aims.length > AIMS_UNFOLDED
  const [open, setOpen] = useState(isTomorrow)
  const id = useId()

  return (
    <li className="ahead-day">
      <h3>
        <span className="visually-hidden">
          {isTomorrow && 'Tomorrow, '}
          {formatFullDay(day)}
        </span>
        <span className="ahead-tile" aria-hidden="true">
          <span className="ahead-weekday">{isTomorrow ? 'Tomorrow' : weekdayName(day)}</span>
          <span className="ahead-date">{formatShort(day)}</span>
        </span>
      </h3>
      <div className="ahead-aims">
        {folds && (
          <button
            type="button"
            className="ahead-fold"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
          >
            <span className="ahead-count">{plural(aims.length, 'goal')}</span>{' '}
            <span className="ahead-names">{!open && aims.map(({ aim }) => aim).join(', ')}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        )}
        <ul id={id} hidden={folds && !open}>
          {aims.map((goal) => (
            <AheadGoal key={goal.id} goal={goal} day={day} />
          ))}
        </ul>
      </div>
    </li>
  )
}

/** One aim on one day. It opens in place, to look it up without leaving the page. */
function AheadGoal({ goal, day }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const time = timeOn(goal, day)

  return (
    <li className="ahead-goal" data-once={!goal.repeats || undefined}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="ahead-time">{time ? <TimeSpan time={time} /> : 'Any time'}</span>{' '}
        <span className="ahead-aim">{goal.aim}</span>{' '}
        {!goal.repeats && <span className="ahead-once">One date</span>}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id={id} className="ahead-details" hidden={!open}>
        <p>
          {describeGoal(goal, numberFor(goal, { start: day, end: day }))}
          {goal.movedFrom && `, moved from ${formatDate(goal.movedFrom)}`}
        </p>
        {goal.details && <p className="ahead-notes">{goal.details}</p>}
        <Link to={`/plan/${goal.id}`} aria-label={`Edit goal “${goal.aim}”`}>
          Edit goal
        </Link>
      </div>
    </li>
  )
}
