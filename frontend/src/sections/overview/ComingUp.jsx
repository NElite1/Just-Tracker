import { useStore } from '../../data/useStore.js'
import { addDays, formatDay, nameOfRange } from '../../lib/dates.js'
import { dayAimsOn } from '../../lib/progress.js'
import { timeOn } from '../../lib/times.js'
import { AimChip } from '../../ui/AimChip.jsx'

const DAYS_AHEAD = 7

/**
 * The next week's aims set for chosen weekdays or for one date, so tomorrow's
 * plan is seen today. Aims for every day are left out: they would fill each row.
 */
export function ComingUp() {
  const { data, today } = useStore()
  const days = []
  for (let step = 1; step <= DAYS_AHEAD; step += 1) {
    const day = addDays(today, step)
    const aims = dayAimsOn(day, data.goals, data.log).filter((goal) => !goal.repeats || goal.weekdays)
    if (aims.length) days.push({ day, aims })
  }
  if (days.length === 0) return null

  return (
    <section className="coming-up panel" aria-labelledby="coming-up-title">
      <h2 id="coming-up-title">Coming up</h2>
      <ol>
        {days.map(({ day, aims }) => (
          <li key={day} className="coming-day">
            <h3>
              {day === addDays(today, 1) ? 'Tomorrow' : nameOfRange('day', { start: day, end: day }, today)}
              {day === addDays(today, 1) && <span>{formatDay(day, today)}</span>}
            </h3>
            <ul>
              {aims.map((goal) => (
                <li key={goal.id}>
                  <AimChip
                    goal={goal}
                    time={timeOn(goal, day)}
                    to={`/plan/${goal.id}`}
                    data-once={!goal.repeats || undefined}
                  />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}
