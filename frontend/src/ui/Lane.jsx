import './lane.css'

/**
 * The color behind a row: it fills from the left as far as the goal has come.
 * `now` is the share of the period that has passed, marked on the top and bottom
 * edge. When the goal is `behind`, the stretch between the two is tinted in the
 * color of its period: time that is gone and not yet caught up with.
 * Decorative for screen readers: the row says the same in words.
 * The row around it needs the class `lane` and a `data-state`.
 */
export function Lane({ share, now = null, behind = false }) {
  return (
    <>
      {behind && <span className="lane-gap" style={{ '--now': now }} aria-hidden="true" />}
      <span className="lane-fill" style={{ '--share': share }} aria-hidden="true" />
      {now !== null && <span className="lane-now" style={{ '--now': now }} aria-hidden="true" />}
    </>
  )
}

/** Names the marks on the lanes below it. */
export function NowLabel({ now }) {
  return (
    <p className="now-label" style={{ '--now': now }} aria-hidden="true">
      <span>Now</span>
    </p>
  )
}
