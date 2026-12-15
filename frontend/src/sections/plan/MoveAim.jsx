import { CalendarArrowUp } from 'lucide-react'
import { useId, useState } from 'react'
import { addDays, isKey } from '../../lib/dates.js'
import './move-aim.css'

/**
 * Gives a missed one-date aim its second and last chance: today, or a day the
 * user picks. Never a day in the past. The reducer refuses a second move.
 */
export function MoveAim({ aim, today, onMove }) {
  const id = useId()
  const [picking, setPicking] = useState(false)
  const [day, setDay] = useState(addDays(today, 1))
  const valid = isKey(day) && day >= today

  if (!picking) {
    return (
      <div className="button-row">
        <button type="button" className="button" onClick={() => onMove(today)} aria-label={`Do “${aim}” today`}>
          <CalendarArrowUp size={16} aria-hidden="true" />
          Do it today
        </button>
        <button type="button" className="button button-quiet" onClick={() => setPicking(true)}>
          Pick a day
        </button>
      </div>
    )
  }

  return (
    <form
      className="move-date"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) onMove(day)
      }}
    >
      <div className="field">
        <label className="field-label" htmlFor={`${id}-day`}>
          Move “{aim}” to
        </label>
        <input
          id={`${id}-day`}
          className="input"
          type="date"
          value={day}
          min={today}
          // Opened on purpose: the next thing to do is pick the day.
          autoFocus
          onChange={(event) => setDay(event.target.value)}
        />
      </div>
      <button type="submit" className="button button-main" disabled={!valid}>
        Move
      </button>
      <button type="button" className="button button-quiet" onClick={() => setPicking(false)}>
        Cancel
      </button>
    </form>
  )
}
