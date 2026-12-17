import { scrollToId } from '../../ui/scrollToId.js'
import { useCheck } from './useCheck.js'

export function CheckNav() {
  const { day, week } = useCheck()
  const parts = [
    ['goals-day', 'Today', day],
    ['goals-week', 'This week', week],
  ]
  return (
    <>
      <h2 className="sidebar-title">Goals</h2>
      <ul className="sidebar-list">
        {parts
          .filter(([, , { rows }]) => rows.length > 0)
          .map(([id, name, { done, rows }]) => (
            <li key={id}>
              <button type="button" className="sidebar-item" onClick={() => scrollToId(id)}>
                <span className="sidebar-item-name">{name}</span>
                <span className="sidebar-count">
                  {done} of {rows.length}
                </span>
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}
