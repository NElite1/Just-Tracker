import { rangeOf } from '../lib/dates.js'
import { canMove, hasProgress, numberFor } from '../lib/progress.js'
import { stampChanges } from './changes.js'
import { mergeData } from './merge.js'
import { cleanTimes, cleanWeekdays, isOneDate } from './model.js'

// These bring the times of their changes with them.
const STAMPED = ['replace', 'sync/merge']

/** One change, and a note of when it was made (`action.at`), for mixing with another device later. */
export function update(data, action) {
  const next = reduce(data, action)
  return STAMPED.includes(action.type) ? next : stampChanges(data, next, action.at)
}

/** Every change to the data goes through here. Pure: old data in, new data out. */
export function reduce(data, action) {
  switch (action.type) {
    case 'replace':
      return action.data

    // Mixed with what is here now, so a tap made during a sync is kept.
    case 'sync/merge':
      return mergeData(data, action.theirs)

    case 'goal/add':
      return { ...data, goals: [...data.goals, action.goal] }

    case 'goal/edit':
      return {
        ...data,
        goals: data.goals.map((goal) => (goal.id === action.id ? editGoal(goal, action, data) : goal)),
      }

    case 'goal/stop':
      return {
        ...data,
        goals: data.goals.map((goal) => (goal.id === action.id ? { ...goal, stoppedOn: action.today } : goal)),
      }

    // A one-date goal may be moved to another day once, and never into the past.
    case 'goal/move':
      return {
        ...data,
        goals: data.goals.map((goal) =>
          goal.id === action.id && canMove(goal) && action.to >= action.today
            ? { ...goal, startsOn: action.to, movedFrom: goal.startsOn }
            : goal,
        ),
      }

    case 'goal/delete': {
      const log = {}
      for (const [day, entries] of Object.entries(data.log)) {
        const { [action.id]: _removed, ...rest } = entries
        if (Object.keys(rest).length) log[day] = rest
      }
      return { ...data, goals: data.goals.filter((goal) => goal.id !== action.id), log }
    }

    case 'log/add':
      return setAmount(data, action, (data.log[action.day]?.[action.goalId] ?? 0) + action.by)

    case 'log/set':
      return setAmount(data, action, action.amount)

    case 'story/save': {
      const { story, photos } = action
      const before = data.stories.find((item) => item.id === story.id)
      const dropped = before?.photoIds.filter((id) => !story.photoIds.includes(id))
      return {
        ...data,
        stories: before ? data.stories.map((item) => (item.id === story.id ? story : item)) : [...data.stories, story],
        photos: withPhotos(data.photos, photos, dropped),
      }
    }

    case 'story/delete': {
      const story = data.stories.find((item) => item.id === action.id)
      return {
        ...data,
        stories: data.stories.filter((item) => item.id !== action.id),
        photos: withPhotos(data.photos, null, story?.photoIds),
      }
    }

    case 'reminder/save': {
      const { reminder } = action
      const known = data.reminders.some((item) => item.id === reminder.id)
      return {
        ...data,
        reminders: known
          ? data.reminders.map((item) => (item.id === reminder.id ? reminder : item))
          : [...data.reminders, reminder],
      }
    }

    case 'reminder/delete':
      return { ...data, reminders: data.reminders.filter((item) => item.id !== action.id) }

    case 'profile/save':
      return { ...data, profile: { ...data.profile, ...action.profile } }

    case 'settings/set':
      return { ...data, settings: { ...data.settings, ...action.settings } }

    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}

const isOneDateStarted = (goal, today) => isOneDate(goal) && goal.startsOn <= today

function editGoal(goal, { fields, today }, data) {
  const { aim, unit, details, number } = fields
  // The time of day doesn't touch any score, so it may change at any moment.
  const next = { ...goal, aim, unit, details, times: cleanTimes(fields.times, goal) }

  // Nothing logged yet: the goal is still a draft and every field may change.
  if (!hasProgress(goal.id, data.log)) {
    const { period, repeats, startsOn } = fields
    // The date of a one-date goal is fixed once that day has come. After that
    // it can only be moved, and only once.
    const fixedDate = isOneDateStarted(goal, today)
    const weekdays = period === 'day' && repeats ? cleanWeekdays(fields.weekdays) : null
    if (fixedDate) return { ...next, numbers: [{ from: goal.startsOn, value: number }] }
    const times = cleanTimes(fields.times, { period, repeats, weekdays })
    return { ...next, period, repeats, weekdays, times, startsOn, numbers: [{ from: startsOn, value: number }] }
  }

  // Otherwise a new number counts from the current period on, so past periods
  // keep the score they had.
  const day = today < goal.startsOn ? goal.startsOn : today
  const range = rangeOf(goal.period, day, data.settings.weekStart)
  if (numberFor(goal, range) === number) return next
  const earlier = goal.numbers.filter((entry) => entry.from < range.start)
  return { ...next, numbers: [...earlier, { from: range.start, value: number }] }
}

function setAmount(data, { day, goalId }, amount) {
  const entries = { ...data.log[day] }
  const tidy = Math.round(amount * 1000) / 1000
  if (tidy > 0) entries[goalId] = tidy
  else delete entries[goalId]

  const log = { ...data.log }
  if (Object.keys(entries).length) log[day] = entries
  else delete log[day]
  return { ...data, log }
}

/** Keeps the same object when no photo changed, so photos are not saved again for nothing. */
function withPhotos(photos, added, dropped) {
  const hasAdded = added && Object.keys(added).length > 0
  if (!hasAdded && !dropped?.length) return photos
  const next = { ...photos, ...added }
  for (const id of dropped ?? []) delete next[id]
  return next
}
