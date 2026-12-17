import { weekdayLong, weekdayShort, weekdaysInOrder } from '../lib/dates.js'

/** The seven weekdays to switch on and off. `picked`: their numbers, 0 is Sunday. */
export function WeekdayPicks({ picked, onChange, weekStart, disabled, errorId, ref }) {
  const toggle = (weekday) =>
    onChange(picked.includes(weekday) ? picked.filter((day) => day !== weekday) : [...picked, weekday])

  return (
    <fieldset className="field" disabled={disabled} ref={ref}>
      <legend className="visually-hidden">Weekdays</legend>
      <div className="segmented weekday-picks">
        {weekdaysInOrder(weekStart).map((weekday) => (
          <label key={weekday} title={weekdayLong(weekday)}>
            <input
              type="checkbox"
              checked={picked.includes(weekday)}
              aria-label={weekdayLong(weekday)}
              aria-invalid={Boolean(errorId)}
              aria-describedby={errorId}
              onChange={() => toggle(weekday)}
            />
            {weekdayShort(weekday)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
