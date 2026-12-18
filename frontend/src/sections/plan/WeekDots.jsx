import { weekdaysInOrder } from '../../lib/dates.js'

/** The seven weekdays as small squares, the ones a daily goal counts on filled. The words beside it say the same. */
export function WeekDots({ weekdays, weekStart }) {
  return (
    <span className="week-dots" aria-hidden="true">
      {weekdaysInOrder(weekStart).map((weekday) => (
        <span key={weekday} data-on={!weekdays || weekdays.includes(weekday) || undefined} />
      ))}
    </span>
  )
}
