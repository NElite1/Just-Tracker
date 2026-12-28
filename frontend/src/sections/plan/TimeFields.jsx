import { Plus, X } from 'lucide-react'
import { Link } from 'react-router'
import { isOneDate } from '../../data/model.js'
import { formatDate } from '../../lib/dates.js'
import { describeWeekdays } from '../../lib/text.js'
import { lengthOf, sayTime } from '../../lib/times.js'
import { useDevice } from '../../reminders/useDevice.js'
import { FieldError } from '../../ui/FieldError.jsx'
import { WeekdayPicks } from '../../ui/WeekdayPicks.jsx'
import { emptySlot, freeDays, USUAL } from './timeDraft.js'

const MAX_OVERLAPS = 3

/**
 * When a daily goal starts and finishes, and other times for some of its days.
 * `slots`, `days` and `errors` as in timeDraft.js. `overlaps`: from overlapsOf.
 */
export function TimeFields({ id, slots, onChange, days, weekStart, errors, overlaps, oneDate }) {
  const notifies = useDevice()?.on
  const [usual, ...others] = slots
  const free = freeDays(slots, days)
  const change = (key, part) => onChange(slots.map((slot) => (slot.key === key ? { ...slot, ...part } : slot)))
  const add = () => {
    const key = Math.max(0, ...others.map((slot) => slot.key)) + 1
    onChange([...slots, emptySlot(key, [])])
  }

  return (
    <div className="times">
      <StartAndFinish
        id={`${id}-${USUAL}`}
        slot={usual}
        optional
        error={errors[USUAL]}
        onChange={(part) => change(USUAL, part)}
        clearLabel="No time"
        onClear={usual.start || usual.end ? () => change(USUAL, { start: '', end: '' }) : null}
      />
      <p className="field-hint">
        {usual.start ? (
          <>
            Reminds you at the start, unless the goal is already done.{' '}
            {!notifies && (
              <>
                Turn on notifications in <Link to="/reminders">Reminders</Link> first.
              </>
            )}
          </>
        ) : (
          'Goals with a time come first in your lists, and remind you at the start.'
        )}
      </p>

      {days.length > 0 &&
        others.map((slot) => {
          const error = errors[slot.key]
          return (
            <div key={slot.key} className="other-time" role="group" aria-label="Another time">
              <WeekdayPicks
                id={`${id}-${slot.key}-days`}
                legend="Another time on"
                picked={slot.weekdays.filter((day) => days.includes(day))}
                offered={[...free, ...slot.weekdays]}
                onChange={(weekdays) => change(slot.key, { weekdays })}
                weekStart={weekStart}
                errorId={error?.field === 'days' ? `${id}-${slot.key}-error` : undefined}
              />
              <StartAndFinish
                id={`${id}-${slot.key}`}
                slot={slot}
                error={error}
                onChange={(part) => change(slot.key, part)}
                clearLabel="Remove this time"
                onClear={() => onChange(slots.filter((item) => item.key !== slot.key))}
              />
            </div>
          )
        })}

      {overlaps.length > 0 && (
        <div className="overlaps" role="status">
          {overlaps.slice(0, MAX_OVERLAPS).map((overlap) => (
            <p key={`${overlap.goal.id}-${overlap.time.start}`}>{describeOverlap(overlap, oneDate)}</p>
          ))}
          {overlaps.length > MAX_OVERLAPS && <p>And {overlaps.length - MAX_OVERLAPS} more at the same time.</p>}
        </div>
      )}

      {free.length > 0 && (usual.start || others.length > 0) && (
        <button type="button" className="button button-quiet add-time" onClick={add}>
          <Plus size={16} aria-hidden="true" />
          Another time on some days
        </button>
      )}
    </div>
  )
}

/** "Overlaps with “Breakfast”, 06:30 to 07:30, every Mon and Wed." Without the days when there is nothing to tell apart. */
function describeOverlap({ goal, time, weekdays }, oneDate) {
  const parts = [`Overlaps with “${goal.aim}”`, sayTime(time)]
  if (isOneDate(goal) && !oneDate) parts.push(`on ${formatDate(goal.startsOn)}`)
  else if (!oneDate && weekdays.length < 7) parts.push(`every ${describeWeekdays(weekdays)}`)
  return `${parts.join(', ')}.`
}

/** One pair of times. The button at its end keeps its place while there is nothing to clear, so nothing moves. */
function StartAndFinish({ id, slot, optional, error, onChange, clearLabel, onClear }) {
  const nextDay = slot.start && slot.end && slot.end < slot.start
  const field = (name, label) => (
    <div className="field">
      <label className="field-label" htmlFor={`${id}-${name}`}>
        {label} {(optional || name === 'end') && <span className="optional">(optional)</span>}
      </label>
      <input
        id={`${id}-${name}`}
        className="input input-time"
        type="time"
        value={slot[name]}
        aria-invalid={error?.field === name}
        aria-describedby={error?.field === name ? `${id}-error` : nextDay ? `${id}-next` : undefined}
        onChange={(event) => onChange({ [name]: event.target.value })}
      />
    </div>
  )
  return (
    <div className="start-finish">
      {field('start', 'Start at')}
      {field('end', 'Finish at')}
      <button
        type="button"
        className="icon-button"
        disabled={!onClear}
        aria-label={clearLabel}
        title={onClear ? clearLabel : undefined}
        onClick={onClear ?? undefined}
      >
        <X size={18} />
      </button>
      <FieldError id={`${id}-error`} text={error?.text} />
      {nextDay && !error && (
        <p className="field-hint" id={`${id}-next`}>
          Finishes at {slot.end} the next day, {lengthOf(slot)} later.
        </p>
      )}
    </div>
  )
}
