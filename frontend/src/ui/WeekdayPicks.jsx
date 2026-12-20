import { weekdayLong, weekdayShort, weekdaysInOrder } from '../lib/dates.js'

/**
 * The seven weekdays to switch on and off. `picked`: their numbers, 0 is Sunday.
 * `offered`: the ones that can be picked, all of them when left out. `legend` is
 * shown when given.
 */
export function WeekdayPicks({ id, legend, picked, offered, onChange, weekStart, disabled, errorId, ref }) {
  const toggle = (weekday) =>
    onChange(picked.includes(weekday) ? picked.filter((day) => day !== weekday) : [...picked, weekday])

  return (
    <fieldset className="field" id={id} disabled={disabled} ref={ref}>
      <legend className={legend ? 'field-label segmented-legend' : 'visually-hidden'}>{legend ?? 'Weekdays'}</legend>
      <div className="segmented weekday-picks">
        {weekdaysInOrder(weekStart).map((weekday) => (
          <label key={weekday} title={weekdayLong(weekday)}>
            <input
              type="checkbox"
              checked={picked.includes(weekday)}
              disabled={offered && !offered.includes(weekday)}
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
