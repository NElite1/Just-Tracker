// The times of a goal while they are being typed. A slot is one line of the form:
// { key, weekdays, start, end } with '' for what is empty. The first slot is the
// usual time, the others are for chosen weekdays.

import { weekdaysInOrder } from '../../lib/dates.js'

export const USUAL = 'usual'
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

export const emptySlot = (key = USUAL, weekdays = null) => ({ key, weekdays, start: '', end: '' })

export function slotsOf(goal) {
  const slots = (goal?.times ?? []).map((time, index) => ({
    key: time.weekdays ? index : USUAL,
    weekdays: time.weekdays,
    start: time.start,
    end: time.end ?? '',
  }))
  return slots[0]?.key === USUAL ? slots : [emptySlot(), ...slots]
}

/** The days that may get another time: those of the goal, when it has more than one. */
export function daysToVary({ repeats, weekdays }) {
  const days = repeats ? (weekdays ?? ALL_DAYS) : []
  return days.length > 1 ? days : []
}

/** The days still without a time of their own, in the order of the week. */
export const freeDays = (slots, days) =>
  weekdaysInOrder().filter((day) => days.includes(day) && !slots.some(({ weekdays }) => weekdays?.includes(day)))

/**
 * What the form would save, and what is still wrong: { times, errors }. `errors`
 * has { field, text } for each slot that can't be read, by its key. Slots for days
 * the goal no longer has count as having none picked.
 */
export function readSlots(slots, days) {
  const errors = {}
  const times = []
  for (const { key, weekdays, start, end } of slots) {
    const usual = key === USUAL
    if (!usual && !days.length) continue
    const picked = usual ? null : weekdays.filter((day) => days.includes(day))
    if (picked?.length === 0) errors[key] = { field: 'days', text: 'Pick at least one day.' }
    else if (!start && (end || !usual)) errors[key] = { field: 'start', text: 'Pick when it starts.' }
    else if (start && start === end) errors[key] = { field: 'end', text: 'Pick a finish after the start.' }
    else if (start) times.push({ start, end: end || null, weekdays: picked })
  }
  return { times, errors }
}
