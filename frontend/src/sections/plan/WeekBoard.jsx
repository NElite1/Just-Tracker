import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { weekdayLong, weekdayOf, weekdayShort, weekdaysInOrder } from '../../lib/dates.js'
import { isPast } from '../../lib/progress.js'

/**
 * The routine of a week: which aims belong to which weekday. Aims for every day
 * sit on one line above, since they would fill every column the same way.
 */
export function WeekBoard({ goals, today, weekStart, goalId }) {
  const daily = goals.filter((goal) => goal.period === 'day' && goal.repeats && !isPast(goal, today, weekStart))
  const everyDay = daily.filter((goal) => !goal.weekdays)
  const someDays = daily.filter((goal) => goal.weekdays)
  const todayWeekday = weekdayOf(today)

  const aimLink = (goal) => (
    <Link
      className="aim-chip"
      to={`/plan/${goal.id}?view=week`}
      aria-current={goal.id === goalId ? 'true' : undefined}
      title={goal.details || undefined}
    >
      {goal.aim}
    </Link>
  )

  return (
    <section className="week-board panel" aria-labelledby="week-board-title">
      <h2 id="week-board-title">Your week</h2>

      {everyDay.length > 0 && (
        <div className="week-every">
          <span className="week-every-label">Every day</span>
          <ul>
            {everyDay.map((goal) => (
              <li key={goal.id}>{aimLink(goal)}</li>
            ))}
          </ul>
        </div>
      )}

      <ol className="week-days">
        {weekdaysInOrder(weekStart).map((weekday) => {
          const aims = someDays.filter((goal) => goal.weekdays.includes(weekday))
          const isToday = weekday === todayWeekday
          return (
            <li key={weekday} className="week-day" data-today={isToday || undefined}>
              <h3>
                <span className="week-day-long">{weekdayLong(weekday)}</span>
                <span className="week-day-short" aria-hidden="true">
                  {weekdayShort(weekday)}
                </span>
                {isToday && <span className="week-day-today">Today</span>}
              </h3>
              {aims.length > 0 && (
                <ul>
                  {aims.map((goal) => (
                    <li key={goal.id}>{aimLink(goal)}</li>
                  ))}
                </ul>
              )}
              <Link
                className="icon-button week-day-add"
                to="/plan?view=week"
                state={{ draft: { period: 'day', weekdays: [weekday] } }}
                aria-label={`New aim for ${weekdayLong(weekday)}s`}
                title={`New aim for ${weekdayLong(weekday)}s`}
              >
                <Plus size={16} />
              </Link>
            </li>
          )
        })}
      </ol>

      {someDays.length === 0 && (
        <p className="plan-empty">
          Aims for chosen weekdays, like Programming on Mondays, have their place here. Use the + of a day to add one.
        </p>
      )}
    </section>
  )
}
