import { Link } from 'react-router'
import { TimeSpan } from './TimeSpan.jsx'

/** A goal as a small link, for lists of many days. `time`: the one it has on that day, or null. */
export function AimChip({ goal, time, ...link }) {
  return (
    <Link className="aim-chip" {...link}>
      {time && (
        <span className="aim-chip-time">
          <TimeSpan time={time} />
        </span>
      )}{' '}
      {goal.aim}
    </Link>
  )
}
