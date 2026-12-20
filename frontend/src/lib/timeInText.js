// Finds a time that was written into the name of a goal: "Street workout at 6 am".

import { isTime } from './dates.js'

const HOUR = String.raw`(\d{1,2})(?::(\d{2}))?(?:\s*([ap])\.?m\b\.?)?`
const BEFORE = String.raw`(?:^|\s)(?:(at|from)\s+)?`
// The end of a word, and no unit: "Run 1:30 hours" says how long, not when.
const AFTER = String.raw`(?=$|[\s,;.!?])(?!\s*(?:h|hrs?|hours?|min|mins|minutes?|km)\b)`
const RANGE = new RegExp(`${BEFORE}${HOUR}\\s*(?:-|–|—|to|till|until)\\s*${HOUR}${AFTER}`, 'gi')
const ONE = new RegExp(`${BEFORE}${HOUR}${AFTER}`, 'gi')

/** `half`: "a" or "p" for am and pm, or nothing for 24 hours. Null when there is no such time. */
function toTime(hour, minute = '00', half) {
  let hours = Number(hour)
  if (half) {
    if (hours < 1 || hours > 12) return null
    hours = (hours % 12) + (half === 'p' ? 12 : 0)
  }
  const time = `${String(hours).padStart(2, '0')}:${minute}`
  return isTime(time) ? time : null
}

function readOne([, word, hour, minute, half], isLast) {
  // A plain number is a time only in "at 18", with nothing after it.
  if (!minute && !half && !(word?.toLowerCase() === 'at' && isLast)) return null
  const start = toTime(hour, minute, half?.toLowerCase())
  return start && { start, end: null }
}

function readRange([, word, hour, minute, half, hour2, minute2, half2], isLast) {
  const plain = !minute && !half && !minute2 && !half2
  if (plain && !(word && isLast)) return null
  const [a, b] = [half?.toLowerCase(), half2?.toLowerCase()]
  // "6 to 7 am" means both, and "11 to 1 pm" starts before noon.
  const other = { a: 'p', p: 'a' }
  let start = toTime(hour, minute, a ?? b)
  let end = toTime(hour2, minute2, b ?? a)
  if (start && end && end <= start) {
    if (!a && b) start = toTime(hour, minute, other[b])
    else if (a && !b) end = toTime(hour2, minute2, other[a])
    // "from 10 to 6" is until 18:00, but "from 23 to 7" is a night.
    else if (!a && !b && start <= '12:59') end = toTime(Number(hour2) + 12, minute2)
  }
  return start && end && start !== end ? { start, end } : null
}

/**
 * { aim, start, end } with the time taken out of the text, or null when it has
 * none or is nothing but a time. `end` is null when there is only a start.
 */
export function readTime(text) {
  for (const [pattern, read] of [
    [RANGE, readRange],
    [ONE, readOne],
  ]) {
    for (const match of text.matchAll(pattern)) {
      const after = text.slice(match.index + match[0].length)
      const time = read(match, !after.trim())
      if (!time) continue
      const aim = `${text.slice(0, match.index)} ${after}`
        .replace(/\s+/g, ' ')
        .replace(/\s+([,;.!?])/g, '$1')
        .replace(/^[\s,;–-]+|[\s,;–-]+$/g, '')
      return aim ? { aim, ...time } : null
    }
  }
  return null
}
