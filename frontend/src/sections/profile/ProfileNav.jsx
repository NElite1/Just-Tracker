import { scrollToId } from '../../ui/scrollToId.js'

const PARTS = [
  ['about-me', 'About me'],
  ['devices', 'My devices'],
  ['share', 'Your data file'],
]

export function ProfileNav() {
  return (
    <>
      <h2 className="sidebar-title">Profile</h2>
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
