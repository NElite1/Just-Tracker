import { LayoutGrid } from 'lucide-react'
import { Link } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { GoalGroup } from '../overview/GoalGroup.jsx'
import { useCheck } from './useCheck.js'
import '../overview/overview.css'
import './check.css'

/** Where a notification leads: only what can be ticked off now, with large buttons. */
export function Check() {
  const { today } = useStore()
  const { day, week } = useCheck()
  const allDone = day.rows.length > 0 && day.done === day.rows.length

  return (
    <div className="page check">
      <h1 className="page-title page-head">{allDone ? 'All done for today' : 'Check your goals'}</h1>
      <div className="check-groups">
        <GoalGroup period="day" day={today} {...day} />
        {week.rows.length > 0 && <GoalGroup period="week" day={today} {...week} />}
      </div>
      <Link className="button" to="/">
        <LayoutGrid size={16} aria-hidden="true" />
        See everything
      </Link>
    </div>
  )
}
