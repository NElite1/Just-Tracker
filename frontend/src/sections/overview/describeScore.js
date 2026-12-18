/** A day's score in words, for the year grid and the week above today's goals. */
export function describeScore({ total, done, percent, others }) {
  if (total) return `${percent}%, ${done} of ${total} daily goals done`
  return others.length ? `Worked on ${others.join(', ')}` : 'No daily goals'
}
