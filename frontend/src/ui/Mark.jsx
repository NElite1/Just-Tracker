import { toPercent } from '../lib/progress.js'
import './mark.css'

/**
 * How far a goal has come, in front of its row: a percentage while it is under
 * way, a drawn check once it is reached. A goal that is simply done or not
 * shows an empty circle instead of 0%, and a cross once its time ran out.
 */
export function Mark({ share, state, simple = false }) {
  return (
    <span className="mark" data-state={state} data-simple={simple || undefined} aria-hidden="true">
      {!simple && <span className="mark-percent">{toPercent(share)}%</span>}
      <svg viewBox="0 0 28 28">
        <circle className="mark-circle" cx="14" cy="14" r="12" />
        <circle className="mark-disc" cx="14" cy="14" r="13" />
        <path className="mark-cross" d="M10 10l8 8M18 10l-8 8" />
        <path className="mark-check" d="M8.5 14.5l3.8 3.8 7.2-8" pathLength="1" />
      </svg>
    </span>
  )
}
