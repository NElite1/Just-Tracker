// The file made by Profile > Your data file. It is the whole document plus a marker and
// a date. A file is checked completely before anything on the device changes:
// it either opens in full or is refused with a reason.

import { isKey, isTime, PERIODS } from '../lib/dates.js'
import { countDays } from '../lib/progress.js'
import {
  APP_TIMES,
  cleanTimes,
  cleanWeekdays,
  emptyData,
  GENDERS,
  timesFrom,
  VERSION,
  WEEK_STARTS,
} from './model.js'

const APP = 'just-tracker'

export class BackupError extends Error {}

/** With a day for a copy that stays as it is, without one for a file that is replaced with every save. */
export const backupName = (today) => (today ? `${APP}-${today}.json` : `${APP}.json`)

export function toBackup(data, savedAt = new Date()) {
  return JSON.stringify({ app: APP, savedAt: savedAt.toISOString(), ...data }, null, 2)
}

/**
 * `known`: photos already on this device. A synced device leaves those out of
 * what it sends, and the stories still find them here.
 */
export function readBackup(text, known = {}) {
  let file
  try {
    file = JSON.parse(text)
  } catch {
    throw new BackupError('This file can’t be read. It may be cut off, or not a Just-Tracker file.')
  }
  if (!isObject(file) || file.app !== APP) throw new BackupError('This is not a Just-Tracker file.')
  if (!Number.isInteger(file.version) || file.version < 1) damaged('version')
  if (file.version > VERSION) {
    throw new BackupError('This file comes from a newer Just-Tracker. Update the app here, then open it again.')
  }

  const goals = list(file.goals, 'goals').map(readGoal)
  const goalIds = new Set(goals.map((goal) => goal.id))
  if (goalIds.size !== goals.length) damaged('goals')

  const photos = { ...known }
  for (const [id, photo] of Object.entries(object(file.photos, 'photos'))) {
    if (!isId(id) || !isPhoto(photo)) damaged('photos')
    photos[id] = photo
  }

  const stories = list(file.stories, 'stories').map((story) => readStory(story, photos))
  const storyIds = new Set(stories.map((story) => story.id))
  if (storyIds.size !== stories.length) damaged('stories')

  const reminders = list(file.reminders ?? [], 'reminders').map(readReminder)
  const reminderIds = new Set(reminders.map((reminder) => reminder.id))
  if (reminderIds.size !== reminders.length) damaged('reminders')

  const savedAt = new Date(file.savedAt)
  return {
    savedAt: Number.isNaN(savedAt.getTime()) ? null : savedAt,
    data: {
      version: VERSION,
      profile: readProfile(object(file.profile, 'profile')),
      settings: readSettings(isObject(file.settings) ? file.settings : {}),
      goals,
      log: readLog(object(file.log, 'progress'), goalIds),
      stories,
      reminders,
      photos,
      changed: readChanged(file.changed, { goals: goalIds, stories: storyIds, reminders: reminderIds }),
    },
  }
}

/** What a document holds, in numbers, to compare a file with this device. */
export function summarize(data) {
  return {
    goals: data.goals.length,
    days: countDays(data.goals, data.log).active,
    stories: data.stories.length,
    photos: Object.keys(data.photos).length + (data.profile.photo ? 1 : 0),
  }
}

// ---- Checks ---------------------------------------------------------------

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value) => typeof value === 'string'
const isId = (value) => isText(value) && /^[A-Za-z0-9-]{1,64}$/.test(value)
const isAmount = (value) => Number.isFinite(value) && value > 0
// Only pictures stored inside the file. A web address here could make the app call out.
const isPhoto = (value) => isText(value) && /^data:image\/(png|jpeg|webp|gif);base64,/.test(value)

function damaged(part) {
  throw new BackupError(`This file is damaged (${part}), so nothing was opened.`)
}

function list(value, part) {
  if (!Array.isArray(value)) damaged(part)
  return value
}

function object(value, part) {
  if (!isObject(value)) damaged(part)
  return value
}

function readGoal(goal) {
  const ok =
    isObject(goal) &&
    isId(goal.id) &&
    isText(goal.aim) &&
    goal.aim.trim() !== '' &&
    PERIODS.includes(goal.period) &&
    Array.isArray(goal.numbers) &&
    goal.numbers.length > 0 &&
    goal.numbers.every((entry) => isObject(entry) && isKey(entry.from) && isAmount(entry.value)) &&
    isKey(goal.startsOn) &&
    (goal.stoppedOn == null || isKey(goal.stoppedOn)) &&
    (goal.movedFrom == null || isKey(goal.movedFrom))
  if (!ok) damaged('goals')
  const repeats = goal.repeats !== false
  const oneDate = goal.period === 'day' && !repeats
  // Weekdays count only for a daily goal that repeats, and only when the list is sound.
  const weekdays = goal.period === 'day' && repeats && soundWeekdays(goal.weekdays) ? cleanWeekdays(goal.weekdays) : null
  return {
    id: goal.id,
    aim: goal.aim,
    period: goal.period,
    numbers: goal.numbers
      .map(({ from, value }) => ({ from, value }))
      .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)),
    unit: isText(goal.unit) ? goal.unit : '',
    details: isText(goal.details) ? goal.details : '',
    repeats,
    weekdays,
    times: cleanTimes(goal.times ?? timesFrom(goal.remindAt), { period: goal.period, repeats, weekdays }),
    startsOn: goal.startsOn,
    movedFrom: oneDate ? (goal.movedFrom ?? null) : null,
    stoppedOn: goal.stoppedOn ?? null,
  }
}

const soundWeekdays = (value) =>
  Array.isArray(value) &&
  new Set(value).size === value.length &&
  value.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)

function readLog(log, goalIds) {
  const clean = {}
  for (const [day, entries] of Object.entries(log)) {
    if (!isKey(day) || !isObject(entries)) damaged('progress')
    for (const [id, amount] of Object.entries(entries)) {
      if (!Number.isFinite(amount) || amount < 0) damaged('progress')
      // Progress of a goal that no longer exists has nowhere to show.
      if (amount > 0 && goalIds.has(id)) clean[day] = { ...clean[day], [id]: amount }
    }
  }
  return clean
}

function readStory(story, photos) {
  const ok =
    isObject(story) &&
    isId(story.id) &&
    isKey(story.date) &&
    isText(story.title) &&
    isText(story.text) &&
    Array.isArray(story.photoIds)
  if (!ok) damaged('stories')
  const { goal } = story
  const linked = isObject(goal) && isId(goal.id) && isText(goal.aim) && isKey(goal.start)
  return {
    id: story.id,
    date: story.date,
    title: story.title,
    text: story.text,
    photoIds: story.photoIds.filter((id) => Object.hasOwn(photos, id)),
    goal: linked ? { id: goal.id, aim: goal.aim, start: goal.start } : null,
  }
}

function readReminder(reminder) {
  const ok =
    isObject(reminder) &&
    isId(reminder.id) &&
    isText(reminder.text) &&
    reminder.text.trim() !== '' &&
    isTime(reminder.at)
  if (!ok) damaged('reminders')
  const weekdays = soundWeekdays(reminder.weekdays) ? cleanWeekdays(reminder.weekdays) : null
  return { id: reminder.id, text: reminder.text, at: reminder.at, weekdays }
}

/** A time that is missing or makes no sense is the usual one. null stays: the user turned it off. */
function readSettings(settings) {
  const usual = emptyData().settings
  const time = (value, fallback) => (value === null || isTime(value) ? value : fallback)
  return {
    weekStart: WEEK_STARTS.includes(settings.weekStart) ? settings.weekStart : usual.weekStart,
    ...Object.fromEntries(APP_TIMES.map((name) => [name, time(settings[name], usual[name])])),
  }
}

function readProfile(profile) {
  return {
    name: isText(profile.name) ? profile.name : '',
    photo: isPhoto(profile.photo) ? profile.photo : null,
    gender: GENDERS.includes(profile.gender) ? profile.gender : null,
    birthdate: isKey(profile.birthdate) ? profile.birthdate : null,
    bio: isText(profile.bio) ? profile.bio : '',
  }
}

/** Times that make no sense are left out: the thing then counts as old, and nothing is lost. */
function readChanged(changed, ids) {
  const times = (value, keep) =>
    Object.fromEntries(
      Object.entries(isObject(value) ? value : {}).filter(
        ([key, time]) => keep(key) && Number.isSafeInteger(time) && time > 0,
      ),
    )
  const empty = emptyData()
  const log = {}
  for (const [day, entries] of Object.entries(isObject(changed?.log) ? changed.log : {})) {
    const sound = times(entries, (id) => ids.goals.has(id))
    if (isKey(day) && Object.keys(sound).length) log[day] = sound
  }
  return {
    goals: times(changed?.goals, (id) => ids.goals.has(id)),
    stories: times(changed?.stories, (id) => ids.stories.has(id)),
    reminders: times(changed?.reminders, (id) => ids.reminders.has(id)),
    log,
    profile: times(changed?.profile, (field) => Object.hasOwn(empty.profile, field)),
    settings: times(changed?.settings, (field) => Object.hasOwn(empty.settings, field)),
    deleted: times(changed?.deleted, (id) => isId(id) && !Object.values(ids).some((known) => known.has(id))),
  }
}
