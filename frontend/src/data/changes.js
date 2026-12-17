// Notes down when each thing changed, by comparing the data before and after
// an action. The actions themselves don't need to know about it.

import { LISTS } from './model.js'

/** A new time is later than the one before it, even when the clock was set back. */
const later = (time = 0, at) => Math.max(at, time + 1)

export function stampChanges(before, after, at) {
  if (before === after) return after
  const changed = { ...after.changed }
  const deleted = { ...changed.deleted }

  for (const part of LISTS) {
    if (before[part] === after[part]) continue
    changed[part] = stampItems(before[part], after[part], changed[part], deleted, at)
  }
  for (const part of ['profile', 'settings']) {
    if (before[part] !== after[part]) changed[part] = stampFields(before[part], after[part], changed[part], at)
  }
  if (before.log !== after.log) {
    changed.log = stampLog(before.log, after.log, changed.log, new Set(after.goals.map((goal) => goal.id)), at)
  }
  if (Object.keys(deleted).length !== Object.keys(changed.deleted).length) changed.deleted = deleted
  return { ...after, changed }
}

/** Adds what is gone to `deleted`. */
function stampItems(before, after, times, deleted, at) {
  const next = { ...times }
  const gone = new Map(before.map((item) => [item.id, item]))
  for (const item of after) {
    if (gone.get(item.id) !== item) next[item.id] = later(times[item.id], at)
    gone.delete(item.id)
  }
  for (const id of gone.keys()) {
    delete next[id]
    deleted[id] = at
  }
  return next
}

function stampFields(before = {}, after = {}, times = {}, at) {
  const next = { ...times }
  for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[field] !== after[field]) next[field] = later(times[field], at)
  }
  return next
}

/** A time without an amount says that the amount was taken back. */
function stampLog(before, after, times, goalIds, at) {
  const next = { ...times }
  for (const day of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[day] !== after[day]) next[day] = stampFields(before[day], after[day], times[day], at)
  }
  // A deleted goal takes the times of its progress along.
  for (const [day, entries] of Object.entries(next)) {
    const kept = Object.entries(entries).filter(([id]) => goalIds.has(id))
    if (kept.length === Object.keys(entries).length) continue
    if (kept.length) next[day] = Object.fromEntries(kept)
    else delete next[day]
  }
  return next
}
