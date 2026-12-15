import { formatDate, weekdayLong, weekdayShort, weekdaysInOrder } from './dates.js'

const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })

export const formatNumber = (value) => numbers.format(value)

/**
 * Reads a number the way people type it: "8", "2.5", "2,5", "10,000", "10 000".
 * Returns null when it is not a number or is below zero.
 */
export function parseNumber(text) {
  const compact = String(text).replace(/\s/g, '')
  if (!compact) return null
  const grouped = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(compact)
  const value = Number(grouped ? compact.replaceAll(',', '') : compact.replace(',', '.'))
  if (!Number.isFinite(value) || value < 0 || value > 1e9) return null
  return Math.round(value * 1000) / 1000
}

export const plural = (count, one, many = `${one}s`) => `${formatNumber(count)} ${count === 1 ? one : many}`

/**
 * What a goal asks for: "8 glasses a day", "once a week", "12 books, one time",
 * "every Monday", "2 hours every Mon and Wed", "20 pages on 16 December 2026".
 */
export function describeGoal(goal, number) {
  const simple = number === 1 && !goal.unit
  const amount = simple ? '' : `${formatNumber(number)}${goal.unit ? ` ${goal.unit}` : ''}`
  const join = (when) => (amount ? `${amount} ${when}` : when)

  if (!goal.repeats) {
    if (goal.period === 'day' && goal.startsOn) return join(`on ${formatDate(goal.startsOn)}`)
    return amount ? `${amount}, one time` : 'one time'
  }
  if (goal.period === 'day' && goal.weekdays?.length) return join(`every ${describeWeekdays(goal.weekdays)}`)
  return amount ? `${amount} a ${goal.period}` : `once a ${goal.period}`
}

/** "Monday", "Mon and Wed", "Mon, Wed and Fri", "weekday", "weekend". Always Monday first. */
export function describeWeekdays(weekdays) {
  const days = weekdaysInOrder('monday').filter((day) => weekdays.includes(day))
  const key = days.join()
  if (key === '1,2,3,4,5') return 'weekday'
  if (key === '6,0') return 'weekend'
  if (days.length === 1) return weekdayLong(days[0])
  const names = days.map(weekdayShort)
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
