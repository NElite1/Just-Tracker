// Mixes the data of two devices. Both run this with the same two documents and
// must end up with the same result, so nothing here may depend on which of
// them is "mine". The one exception is the name: see below.

import { namesDiffer } from './names.js'

/**
 * The later change of each thing wins, and what was deleted stays deleted.
 * Where neither side has a time, from before version 3, the larger amount or
 * the fuller text wins.
 *
 * Two different names stay as they are, each on its own device. They may be two
 * people, or one who writes the name in two ways, and only the user knows.
 */
export function mergeData(mine, theirs) {
  const a = mine.changed
  const b = theirs.changed
  const deleted = mergeTimes(a.deleted, b.deleted)
  const goals = mergeItems(mine.goals, theirs.goals, a.goals, b.goals, deleted)
  const stories = mergeItems(mine.stories, theirs.stories, a.stories, b.stories, deleted)
  const reminders = mergeItems(mine.reminders, theirs.reminders, a.reminders, b.reminders, deleted)
  const goalIds = new Set(goals.map((goal) => goal.id))
  const log = mergeLog(mine.log, theirs.log, a.log, b.log, goalIds)

  return {
    ...mine,
    profile: {
      ...mergeFields(mine.profile, theirs.profile, a.profile, b.profile),
      ...(namesDiffer(mine.profile.name, theirs.profile.name) && { name: mine.profile.name }),
    },
    settings: mergeFields(mine.settings, theirs.settings, a.settings, b.settings),
    goals,
    log: log.entries,
    stories,
    reminders,
    photos: mergePhotos(mine.photos, theirs.photos, stories),
    changed: {
      goals: onlyIn(goals, mergeTimes(a.goals, b.goals)),
      stories: onlyIn(stories, mergeTimes(a.stories, b.stories)),
      reminders: onlyIn(reminders, mergeTimes(a.reminders, b.reminders)),
      log: log.times,
      profile: mergeTimes(a.profile, b.profile),
      settings: mergeTimes(a.settings, b.settings),
      deleted,
    },
  }
}

/** What a sync changed on this device, in numbers. */
export function describeMerge(before, after) {
  const count = (part) => {
    const earlier = new Map(before[part].map((item) => [item.id, canonical(item)]))
    const result = { added: 0, edited: 0, deleted: 0 }
    for (const item of after[part]) {
      if (!earlier.has(item.id)) result.added += 1
      else if (earlier.get(item.id) !== canonical(item)) result.edited += 1
      earlier.delete(item.id)
    }
    return { ...result, deleted: earlier.size }
  }

  const goalIds = new Set(after.goals.map((goal) => goal.id))
  let logs = 0
  for (const day of keysOf(before.log, after.log)) {
    for (const id of keysOf(before.log[day], after.log[day])) {
      if (goalIds.has(id) && before.log[day]?.[id] !== after.log[day]?.[id]) logs += 1
    }
  }
  return {
    logs,
    goals: count('goals'),
    stories: count('stories'),
    reminders: count('reminders'),
    profile: canonical(before.profile) !== canonical(after.profile),
  }
}

const keysOf = (a = {}, b = {}) => new Set([...Object.keys(a), ...Object.keys(b)])
const timeOf = (times, key) => (times && Object.hasOwn(times, key) ? times[key] : 0)

/** The same text for the same content, whatever order its fields were written in. */
function canonical(value) {
  return JSON.stringify(value, (_key, part) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  )
}

/** Above zero when `a` is the fuller one. Zero only when they are the same. */
function fuller(a, b) {
  const [left, right] = [canonical(a) ?? '', canonical(b) ?? '']
  if (left.length !== right.length) return left.length - right.length
  return left < right ? -1 : left > right ? 1 : 0
}

const pick = (mine, theirs, timeMine, timeTheirs, compare = fuller) =>
  (timeMine - timeTheirs || compare(mine, theirs)) >= 0 ? mine : theirs

function mergeTimes(a, b) {
  return Object.fromEntries([...keysOf(a, b)].map((key) => [key, Math.max(timeOf(a, key), timeOf(b, key))]))
}

const onlyIn = (items, times) =>
  Object.fromEntries(items.filter(({ id }) => timeOf(times, id)).map(({ id }) => [id, times[id]]))

function mergeFields(mine, theirs, timesMine, timesTheirs) {
  return Object.fromEntries(
    Object.keys(mine).map((field) => [
      field,
      pick(mine[field], theirs[field], timeOf(timesMine, field), timeOf(timesTheirs, field)),
    ]),
  )
}

function mergeItems(allMine, allTheirs, timesMine, timesTheirs, deleted) {
  // Without the deleted ones first, or they would have a say in the order.
  const mine = allMine.filter(({ id }) => !timeOf(deleted, id))
  const theirs = allTheirs.filter(({ id }) => !timeOf(deleted, id))
  // The longer list sets the order and the other's own items follow.
  const ids = (items) => items.map((item) => item.id)
  const [first, second] =
    (mine.length - theirs.length || fuller(ids(mine), ids(theirs))) >= 0 ? [mine, theirs] : [theirs, mine]
  const here = new Map(mine.map((item) => [item.id, item]))
  const there = new Map(theirs.map((item) => [item.id, item]))

  return [...new Set([...ids(first), ...ids(second)])].map((id) => {
    if (!here.has(id)) return there.get(id)
    if (!there.has(id)) return here.get(id)
    return pick(here.get(id), there.get(id), timeOf(timesMine, id), timeOf(timesTheirs, id))
  })
}

function mergeLog(mine, theirs, timesMine, timesTheirs, goalIds) {
  const entries = {}
  const times = {}
  const days = new Set([...keysOf(mine, theirs), ...keysOf(timesMine, timesTheirs)])
  for (const day of [...days].sort()) {
    const ids = new Set([...keysOf(mine[day], theirs[day]), ...keysOf(timesMine[day], timesTheirs[day])])
    for (const id of ids) {
      if (!goalIds.has(id)) continue
      const [timeMine, timeTheirs] = [timeOf(timesMine[day], id), timeOf(timesTheirs[day], id)]
      const amount = pick(mine[day]?.[id] ?? 0, theirs[day]?.[id] ?? 0, timeMine, timeTheirs, (a, b) => a - b)
      if (amount > 0) (entries[day] ??= {})[id] = amount
      if (timeMine || timeTheirs) (times[day] ??= {})[id] = Math.max(timeMine, timeTheirs)
    }
  }
  return { entries, times }
}

/** The photos that a story still shows. The same object when that changes nothing, so they aren't saved again. */
function mergePhotos(mine, theirs, stories) {
  const all = { ...theirs, ...mine }
  const used = [...new Set(stories.flatMap((story) => story.photoIds))].filter((id) => Object.hasOwn(all, id))
  if (used.length === Object.keys(mine).length && used.every((id) => Object.hasOwn(mine, id))) return mine
  return Object.fromEntries(used.map((id) => [id, all[id]]))
}
