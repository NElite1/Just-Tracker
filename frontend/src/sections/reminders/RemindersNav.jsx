import { scrollToId } from '../../ui/scrollToId.js'

const PARTS = [
  ['this-device', 'This device'],
  ['app-times', 'From the app'],
  ['own-reminders', 'My own reminders'],
  ['goal-times', 'Goals with a time'],
]

export function RemindersNav() {
  return (
    <>
      <h2 className="sidebar-title">Reminders</h2>
      <ul className="sidebar-list">
        {PARTS.map(([id, name]) => (
          <li key={id}>
            <button type="button" className="sidebar-item" onClick={() => scrollToId(id)}>
              <span className="sidebar-item-name">{name}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
