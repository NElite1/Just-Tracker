// The user's own copy of their data as a file: saving it, remembering when it
// was last saved on this device, and when to remind them. The date belongs to
// this device, so it is kept beside the data and never inside the file.

import { useSyncExternalStore } from 'react'
import { readPreference, writePreference } from '../shell/preferences.js'
import { fromKey } from '../lib/dates.js'
import { backupName, toBackup } from './backup.js'

const DAY = 86_400_000
export const REMIND_AFTER_DAYS = 7
export const SNOOZE_DAYS = 3

const SAVED = 'file-saved'
const SNOOZED = 'file-reminder-snoozed'
const CHANGED = 'just-tracker:file-saved'

/** When a file was last saved here, as an ISO time, or null. */
export const lastSaved = () => readPreference(SAVED, null)

export function markSaved(when = new Date()) {
  writePreference(SAVED, when.toISOString())
  window.dispatchEvent(new Event(CHANGED))
}

export const snoozedUntil = () => readPreference(SNOOZED, null)

export function snoozeReminder(now = new Date()) {
  writePreference(SNOOZED, new Date(now.getTime() + SNOOZE_DAYS * DAY).toISOString())
  window.dispatchEvent(new Event(CHANGED))
}

const subscribe = (listener) => {
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}

/** Re-renders when a file is saved, wherever on the page that happened. */
export const useLastSaved = () => ({
  saved: useSyncExternalStore(subscribe, lastSaved),
  snoozed: useSyncExternalStore(subscribe, snoozedUntil),
})

/**
 * Saves the whole document as a file. On a phone or tablet that can share files,
 * the share sheet opens: save to Files, a cloud drive, or send it to yourself.
 * Elsewhere the file downloads. Gives back 'saved', or 'cancelled' when the
 * share sheet was closed without choosing.
 */
export async function saveBackup(data, today, now = new Date()) {
  const file = new File([toBackup(data, now)], backupName(today), { type: 'application/json' })

  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Just-Tracker data' })
      markSaved(now)
      return 'saved'
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled'
      // Sharing was refused for another reason: a download still works.
    }
  }

  download(file)
  markSaved(now)
  return 'saved'
}

function download(file) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // The download has its own copy by then.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Whether to remind the user to save a file, and why: null, or how many days it
 * has been. Counted from the last save, or for a file never saved, from the
 * first goal. Nothing to remind about without goals, or while snoozed.
 */
export function reminderDue({ data, saved, snoozed, now = new Date() }) {
  if (!data.goals.length) return null
  if (snoozed && now < new Date(snoozed)) return null
  const since = saved
    ? new Date(saved)
    : fromKey(data.goals.reduce((first, goal) => (goal.startsOn < first ? goal.startsOn : first), '9999-12-31'))
  const days = Math.floor((now - since) / DAY)
  return days >= REMIND_AFTER_DAYS ? { days, never: !saved } : null
}
