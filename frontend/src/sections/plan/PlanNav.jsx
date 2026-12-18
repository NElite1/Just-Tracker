import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { groupGoals } from './planGroups.js'

/** Goals as folders, one per period. */
export function PlanNav() {
  const { data, today } = useStore()
  const { goalId } = useParams()
  const [closed, setClosed] = useState({ past: true })
  const groups = groupGoals(data.goals, today, data.settings.weekStart)

  return (
    <>
      <h2 className="sidebar-title">
        Goals
        <Link className="icon-button" to="/plan" state={{ draft: {} }} aria-label="New goal" title="New goal">
          <Plus size={17} />
        </Link>
      </h2>
      {groups.length === 0 && <p className="sidebar-note">No goals yet.</p>}
      <ul className="sidebar-list">
        {groups.map(({ key, name, goals }) => (
          <li key={key}>
            <button
              type="button"
              className="sidebar-item tree-folder"
              data-period={key === 'date' ? 'day' : key}
              aria-expanded={!closed[key]}
              onClick={() => setClosed((now) => ({ ...now, [key]: !now[key] }))}
            >
              <ChevronRight size={15} aria-hidden="true" />
              <span className="sidebar-item-name">{name}</span>
              <span className="sidebar-count">{goals.length}</span>
            </button>
            <ul className="tree-leaves" hidden={closed[key]}>
              {goals.map((goal) => (
                <li key={goal.id}>
                  <Link
                    className="sidebar-item"
                    to={`/plan/${goal.id}`}
                    aria-current={goal.id === goalId ? 'true' : undefined}
                    title={goal.aim}
                  >
                    <span className="sidebar-item-name">{goal.aim}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  )
}
