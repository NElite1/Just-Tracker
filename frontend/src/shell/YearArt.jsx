const WEEKS = 30

/** The same "random" numbers every time, so the picture never changes. */
const roll = (index) => {
  const value = Math.sin(index * 127.1 + 11.7) * 43758.5453
  return value - Math.floor(value)
}

// Pale at the start and fuller toward the end, with a bad day here and there.
const CELLS = Array.from({ length: WEEKS * 7 }, (_, index) => {
  const week = Math.floor(index / 7)
  const level = Math.round((week / WEEKS) * 9 + roll(index) * 5 - 2)
  return { week, day: index % 7, level: roll(index + 900) < 0.05 ? 0 : Math.min(10, Math.max(0, level)) }
})

/** A picture of what the app is about: days turning green, week by week. It says nothing that the text doesn't. */
export function YearArt() {
  return (
    <div className="year-art" aria-hidden="true">
      {CELLS.map(({ week, day, level }) => (
        <span
          key={`${week}-${day}`}
          data-level={level}
          style={{ gridColumn: week + 1, gridRow: day + 1, '--delay': `${week * 34 + day * 12}ms` }}
        />
      ))}
    </div>
  )
}
