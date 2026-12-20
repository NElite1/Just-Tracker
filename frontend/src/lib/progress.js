// How far along things are. Everything here is worked out from goals and the
// log each time it is needed; no percentage is ever stored.
//
// A goal:  { id, aim, period, numbers: [{ from, value }], unit, details,
//            repeats, weekdays, times, startsOn, movedFrom, stoppedOn }
// The log: { "2026-12-14": { [goalId]: amount } }

import { addDays, fromKey, rangeOf } from './dates.js'
import { inOrderOfTime, timeOn } from './times.js'

// Amounts may have decimals, and 0.1 + 0.2 must still count as 0.3.
const tidy = (value) => Math.round(value * 1000) / 1000

/**
 * The number a goal asks for in a period. A changed number counts from the
 * period it was changed in, so earlier periods keep the score they had.
 */
export function numberFor(goal, range) {
  let { value } = goal.numbers[0]
  for (const entry of goal.numbers) {
    if (entry.from <= range.end) value = entry.value
  }
  return value
}

export function amountIn(goalId, range, log) {
  if (range.start === range.end) return log[range.start]?.[goalId] ?? 0
  let total = 0
  for (const day in log) {
    if (day >= range.start && day <= range.end) total += log[day][goalId] ?? 0
  }
  return tidy(total)
}

/**
 * Whether a goal counts in a period: started, not stopped, and a one-time goal
 * only in its own. The period a goal was stopped in still counts if the goal
 * was already reached there. Done is done.
 */
export function appliesTo(goal, range, log) {
  if (goal.startsOn > range.end) return false
  if (!goal.repeats && goal.startsOn < range.start) return false
  if (goal.weekdays && !goal.weekdays.includes(fromKey(range.start).getDay())) return false
  if (!goal.stoppedOn || range.end < goal.stoppedOn) return true
  return range.start <= goal.stoppedOn && amountIn(goal.id, range, log) >= numberFor(goal, range)
}

/** state: "idle" nothing yet, "progress" under way, "done" reached, "missed" the period ended short. */
export function progressOf(goal, range, log, today) {
  const amount = amountIn(goal.id, range, log)
  const number = numberFor(goal, range)
  const share = Math.min(1, amount / number)
  let state = amount > 0 ? 'progress' : 'idle'
  if (share >= 1) state = 'done'
  else if (range.end < today) state = 'missed'
  return { amount, number, share, state }
}

/**
 * Whether a goal has come less far than its week, month or year. Today still
 * has time left, so only the days before it count: nobody is late on a Monday.
 * `place` comes from placeIn.
 */
export const isBehind = (share, place) => Boolean(place) && share < (place.day - 1) / place.days

/** How much one tap adds: 1, or a round amount for goals in the thousands, such as steps. */
export function stepFor(number) {
  return number > 1000 ? 10 ** (Math.floor(Math.log10(number)) - 1) : 1
}

/** A goal that is simply done or not done. */
export const isSimple = (goal, number) => number === 1 && !goal.unit

/** Never shows 100 before it is really reached, nor 0 once something is done. */
export function toPercent(share) {
  if (share <= 0) return 0
  if (share >= 1) return 100
  return Math.min(99, Math.max(1, Math.round(share * 100)))
}

/**
 * A day's score is the average of its daily goals. `level` is the step of green
 * its cell gets, 0 to 10. Work on `others`, the goals that are not part of the
 * score, still earns step 1, so a day with something done is never left empty.
 */
export function dayScore(day, goals, log) {
  const range = { start: day, end: day }
  const others = []
  let sum = 0
  let done = 0
  let total = 0

  for (const goal of goals) {
    const amount = log[day]?.[goal.id] ?? 0
    if (goal.period !== 'day' || !appliesTo(goal, range, log)) {
      if (amount > 0) others.push(goal.aim)
      continue
    }
    const share = Math.min(1, amount / numberFor(goal, range))
    total += 1
    sum += share
    if (share >= 1) done += 1
  }

  const share = total ? (done === total ? 1 : sum / total) : 0
  let level = others.length ? 1 : 0
  if (share >= 1) level = 10
  else if (share > 0) level = Math.max(1, Math.floor(share * 10))
  return { share, percent: toPercent(share), done, total, others, level }
}

/** The first day there is anything to show: the earliest goal or log entry. */
export function firstDay(goals, log) {
  let first = null
  for (const goal of goals) if (!first || goal.startsOn < first) first = goal.startsOn
  for (const day in log) if (!first || day < first) first = day
  return first
}

/**
 * Every goal the user has reached, newest first. Goals that repeat daily are
 * left out: there would be hundreds, and the year grid already shows them.
 */
export function reachedGoals(goals, log, weekStart) {
  const days = Object.keys(log).sort()
  const reached = []
  for (const goal of goals) {
    if (goal.period === 'day' && goal.repeats) continue
    let range = null
    let sum = 0
    let counted = false
    for (const day of days) {
      const amount = log[day][goal.id]
      if (!amount) continue
      if (!range || day > range.end) {
        range = rangeOf(goal.period, day, weekStart)
        sum = 0
        counted = false
      }
      sum = tidy(sum + amount)
      if (!counted && sum >= numberFor(goal, range) && appliesTo(goal, range, log)) {
        counted = true
        reached.push({ goal, range, date: day })
      }
    }
  }
  return reached
    .map((item) => ({
      ...item,
      amount: amountIn(item.goal.id, item.range, log),
      number: numberFor(item.goal, item.range),
    }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

/** A goal with nothing left to do: stopped, or a one-time goal whose period has passed. */
export function isPast(goal, today, weekStart) {
  if (goal.stoppedOn) return true
  return !goal.repeats && rangeOf(goal.period, goal.startsOn, weekStart).end < today
}

export function hasProgress(goalId, log) {
  for (const day in log) if (log[day][goalId]) return true
  return false
}

/** Days with anything logged, and days where every daily goal was finished. */
export function countDays(goals, log) {
  let active = 0
  let full = 0
  for (const day in log) {
    const { level } = dayScore(day, goals, log)
    if (level > 0) active += 1
    if (level === 10) full += 1
  }
  return { active, full }
}

/**
 * The daily goals that count on one day: every-day ones, that weekday's, and that
 * date's. The ones with a time come first, in its order, wherever they are shown.
 */
export function dayAimsOn(day, goals, log) {
  const range = { start: day, end: day }
  const aims = goals.filter((goal) => goal.period === 'day' && appliesTo(goal, range, log))
  return inOrderOfTime(aims, (goal) => timeOn(goal, day))
}

/** A one-date goal not yet moved and not stopped. */
export const canMove = (goal) => goal.period === 'day' && !goal.repeats && !goal.movedFrom && !goal.stoppedOn

/**
 * One-date goals from the last `days` days that were not reached and may still
 * be moved, oldest first.
 */
export function missedAims(goals, log, today, days = 7) {
  const from = addDays(today, -days)
  return goals
    .filter((goal) => canMove(goal) && goal.startsOn < today && goal.startsOn >= from)
    .filter((goal) => {
      const range = { start: goal.startsOn, end: goal.startsOn }
      return amountIn(goal.id, range, log) < numberFor(goal, range)
    })
    .sort((a, b) => (a.startsOn < b.startsOn ? -1 : a.startsOn > b.startsOn ? 1 : 0))
}
