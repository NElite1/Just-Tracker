// The user's other devices: their names, the key shared with each, when they
// were last synced, and a copy of the data from just before the last sync.
// All of it belongs to this device, so it has a small database of its own and
// never travels inside a file.

import { clear, createStore, del, get, set, update } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import { readPreference, writePreference } from '../shell/preferences.js'
import { createId } from './model.js'
import { sameName } from './names.js'

const DAY = 86_400_000
export const SYNC_AFTER_DAYS = 7
export const UNDO_DAYS = 7
const SNOOZE_DAYS = 3
const SNOOZED = 'sync-reminder-snoozed'
export const MAX_NAME = 40

let database = null
const store = () => (database ??= createStore('just-tracker-sync', 'sync'))

// devices: [{ id, name, secret, lastSync, keptNames }], undo: { at, name, first } or null
let state = { me: null, devices: [], undo: null, snoozed: null }
const listeners = new Set()

function setState(next) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useDevices = () => useSyncExternalStore(subscribe, () => state)
export const thisDevice = () => state.me
export const findDevice = (id) => state.devices.find((device) => device.id === id)

/** "iPhone", "Android phone", "Windows computer": a first name for this device. */
export function guessName({ userAgent, maxTouchPoints = 0 } = navigator) {
  if (/iPhone/.test(userAgent)) return 'iPhone'
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iPad'
  if (/Android/.test(userAgent)) return /Mobile/.test(userAgent) ? 'Android phone' : 'Android tablet'
  if (/Macintosh/.test(userAgent)) return 'Mac'
  if (/Windows/.test(userAgent)) return 'Windows computer'
  if (/CrOS/.test(userAgent)) return 'Chromebook'
  if (/Linux/.test(userAgent)) return 'Linux computer'
  return 'My device'
}

/** On start, and again before a sync, as another tab may have changed it. */
export async function loadDevices(now = new Date()) {
  try {
    await update('me', (me) => me ?? { id: createId(), name: guessName() }, store())
    const [me, devices = [], copy] = await Promise.all(['me', 'devices', 'before'].map((key) => get(key, store())))
    const isOld = copy && now - new Date(copy.at) > UNDO_DAYS * DAY
    if (isOld) await del('before', store())
    setState({
      me,
      devices,
      undo: copy && !isOld ? { at: copy.at, name: copy.name, first: copy.first } : null,
      snoozed: readPreference(SNOOZED, null),
    })
  } catch (error) {
    // Nothing is remembered in this browser. A sync by code still works.
    console.warn('Just-Tracker could not read the list of devices', error)
    setState({ me: state.me ?? { id: createId(), name: guessName() } })
  }
}

const cleanName = (name) => name.trim().slice(0, MAX_NAME)

export async function renameMe(name) {
  if (!cleanName(name)) return
  const me = { ...state.me, name: cleanName(name) }
  setState({ me })
  await set('me', me, store()).catch(() => {})
}

async function changeDevices(change) {
  setState({ devices: change(state.devices) })
  await update('devices', (devices = []) => change(devices), store()).catch(() => {})
}

/** After a sync that went well: remembers the device, or updates what is known of it. */
export function rememberDevice({ id, name, secret }, now = new Date()) {
  return changeDevices((devices) => {
    const before = devices.find((item) => item.id === id)
    const device = { ...before, id, name, secret, lastSync: now.toISOString() }
    return [...devices.filter((item) => item.id !== id), device]
  })
}

/** The user wants two names, one on each device. They aren't asked again while both stay. */
export const keepNames = (id, here, there) =>
  changeDevices((devices) =>
    devices.map((device) => (device.id === id ? { ...device, keptNames: { here, there } } : device)),
  )

export const areNamesKept = (device, here, there) =>
  Boolean(device?.keptNames) && sameName(device.keptNames.here, here) && sameName(device.keptNames.there, there)

export const forgetDevice = (id) => changeDevices((devices) => devices.filter((device) => device.id !== id))

/**
 * Keeps the data as it is right before a sync with `other`. False when there was
 * no room for it. Undoing the first sync with a device also forgets the device.
 */
export async function keepBefore(data, { id, name }, now = new Date()) {
  const about = { at: now.toISOString(), name, first: findDevice(id) ? null : id }
  try {
    await set('before', { ...about, data }, store())
    setState({ undo: about })
    return true
  } catch {
    // An older copy would undo more than the last sync.
    await del('before', store()).catch(() => {})
    setState({ undo: null })
    return false
  }
}

/** The data from before the last sync. It can be taken back once. */
export async function takeBefore() {
  const copy = await get('before', store())
  await del('before', store())
  setState({ undo: null })
  if (copy?.first) await forgetDevice(copy.first)
  return copy?.data ?? null
}

/** Part of "Delete everything": other devices and the copy go too. */
export async function forgetEverything() {
  setState({ devices: [], undo: null })
  await clear(store()).catch(() => {})
  await loadDevices()
}

export function snoozeSync(now = new Date()) {
  const snoozed = new Date(now.getTime() + SNOOZE_DAYS * DAY).toISOString()
  writePreference(SNOOZED, snoozed)
  setState({ snoozed })
}

/**
 * The device that was not synced for the longest time, once that is a week:
 * { device, days }, or null. A device can't know whether the other one has
 * something new, so only the time counts.
 */
export function syncDue({ devices, snoozed, now = new Date() }) {
  if (!devices.length || (snoozed && now < new Date(snoozed))) return null
  const device = devices.reduce((oldest, item) => (item.lastSync < oldest.lastSync ? item : oldest))
  const days = Math.floor((now - new Date(device.lastSync)) / DAY)
  return days >= SYNC_AFTER_DAYS ? { device, days } : null
}
