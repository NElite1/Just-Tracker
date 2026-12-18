import { CalendarX2 } from 'lucide-react'
import { useStore } from '../../data/useStore.js'
import { formatDay } from '../../lib/dates.js'
import { missedAims } from '../../lib/progress.js'
import { useToast } from '../../ui/useToast.js'
import { MoveAim } from '../plan/MoveAim.jsx'

/**
 * Aims set for a date in the last week that were not done. Each may be moved
 * once. After that it stays where it is: putting things off is not a plan.
 */
export function MissedAims() {
  const { data, dispatch, today } = useStore()
  const toast = useToast()
  const missed = missedAims(data.goals, data.log, today)
  if (missed.length === 0) return null

  const move = (goal) => (to) => {
    dispatch({ type: 'goal/move', id: goal.id, to, today })
    const when = to === today ? 'today' : formatDay(to, today)
    toast({ text: `“${goal.aim}” moved to ${when}. It can’t be moved again.` })
  }

  return (
    <section className="missed panel" aria-labelledby="missed-title">
      <div className="missed-head">
        <CalendarX2 size={20} aria-hidden="true" />
        <div>
          <h2 id="missed-title">Not done on their day</h2>
          <p>Each can be moved once, so pick a day you will keep.</p>
        </div>
      </div>
      <ul>
        {missed.map((goal) => (
          <li key={goal.id} className="missed-aim">
            <p>
              <strong>{goal.aim}</strong>
              <span>was for {formatDay(goal.startsOn, today)}</span>
            </p>
            <MoveAim aim={goal.aim} today={today} onMove={move(goal)} />
          </li>
        ))}
      </ul>
    </section>
  )
}
