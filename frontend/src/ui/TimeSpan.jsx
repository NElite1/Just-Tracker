import { sayTime } from '../lib/times.js'

/** "06:00–07:00", read out as "06:00 to 07:00". Just "06:00" without a finish. */
export function TimeSpan({ time }) {
  if (!time.end) return time.start
  return (
    <>
      <span aria-hidden="true">
        {time.start}–{time.end}
      </span>
      <span className="visually-hidden">{sayTime(time)}</span>
    </>
  )
}
