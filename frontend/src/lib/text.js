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

/** What a goal asks for: "8 glasses a day", "once a week", "12 books, one time". */
export function describeGoal(goal, number) {
  const simple = number === 1 && !goal.unit
  if (!goal.repeats) return simple ? 'one time' : `${formatNumber(number)}${goal.unit ? ` ${goal.unit}` : ''}, one time`
  if (simple) return `once a ${goal.period}`
  return `${formatNumber(number)}${goal.unit ? ` ${goal.unit}` : ''} a ${goal.period}`
}
