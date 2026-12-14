import { toPercent } from '../lib/progress.js'
import './ring.css'

/**
 * How far a goal has come, as a circle. Orange under way, a green disc with a
 * check when reached, red when its time ran out. Decorative for screen
 * readers: the words next to it say the same.
 */
export function Ring({ share, state, size = 48 }) {
  return (
    <span className="ring" data-state={state} style={{ '--ring-size': `${size}px` }} aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <circle className="ring-track" cx="24" cy="24" r="21" />
        <circle className="ring-arc" cx="24" cy="24" r="21" pathLength="100" strokeDashoffset={100 - share * 100} />
        <circle className="ring-disc" cx="24" cy="24" r="23.5" />
        <path className="ring-check" d="M15.5 24.5l6 6 11.5-12.5" pathLength="1" />
      </svg>
      <span className="ring-percent">{toPercent(share)}%</span>
    </span>
  )
}
