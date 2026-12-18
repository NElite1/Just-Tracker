import { NavLink } from 'react-router'
import { TRACKERS } from './trackers.js'
import './trackers.css'

export function TrackersNav() {
  return (
    <>
      <h2 className="sidebar-title">Trackers</h2>
      <ul className="sidebar-list">
        {TRACKERS.map(({ id, name, Icon }) => (
          <li key={id}>
            <NavLink className="sidebar-item area-item" data-area={id} to={`/trackers/${id}`}>
              <Icon size={17} aria-hidden="true" />
              <span className="sidebar-item-name">{name}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </>
  )
}
