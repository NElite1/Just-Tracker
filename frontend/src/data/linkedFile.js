// Keeping one file on the computer up to date with every change. Only Chrome
// and Edge on a computer let a page write to a file the user picked, so
// elsewhere this stays hidden. The file's handle is remembered in a small
// database of its own, apart from the data, so it never travels inside a file.

import { createStore, del, get, set } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import { backupName, toBackup } from './backup.js'
import { markSaved } from './backupFile.js'

const KEY = 'linked-file'
const MODE = { mode: 'readwrite' }
let database = null
const handles = () => (database ??= createStore('just-tracker-device', 'files'))

let handle = null
// none, on (every change is written), paused (the browser wants a click first) or failed
let state = { status: 'none', name: null }
const listeners = new Set()

function setState(next) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useLinkedFile = () => useSyncExternalStore(subscribe, () => state)

export const canLinkFile = () =>
  typeof window.showSaveFilePicker === 'function' && !window.matchMedia('(pointer: coarse)').matches

async function write(data, now = new Date()) {
  const writable = await handle.createWritable()
  await writable.write(toBackup(data, now))
  await writable.close()
  markSaved(now)
}

/** On start: finds the file linked before. Browsers ask again after a restart, so it may come back paused. */
export async function restoreLink(load = () => get(KEY, handles())) {
  if (!canLinkFile()) return
  try {
    handle = (await load()) ?? null
  } catch {
    handle = null
  }
  if (!handle) return setState({ status: 'none', name: null })
  const granted = (await handle.queryPermission(MODE)) === 'granted'
  setState({ status: granted ? 'on' : 'paused', name: handle.name })
}

/** Lets the user pick or create the file, and writes everything to it at once. False if they backed out. */
export async function linkFile(data, today) {
  let picked
  try {
    picked = await window.showSaveFilePicker({
      suggestedName: backupName(today).replace(/-\d{4}-\d{2}-\d{2}/, ''),
      types: [{ description: 'Just-Tracker file', accept: { 'application/json': ['.json'] } }],
    })
  } catch (error) {
    if (error.name === 'AbortError') return false
    throw error
  }
  handle = picked
  await write(data)
  setState({ status: 'on', name: handle.name })
  // Remembered for the next start. If this browser can't keep it, only that is lost.
  set(KEY, handle, handles()).catch(() => {})
  return true
}

/** After a restart: asks the browser again. Needs the user's click. */
export async function allowLinkedFile(data) {
  if (!handle) return
  if ((await handle.requestPermission(MODE)) !== 'granted') return
  await write(data)
  setState({ status: 'on' })
}

export async function unlinkFile() {
  handle = null
  setState({ status: 'none', name: null })
  await del(KEY, handles()).catch(() => {})
}

/** Writes the latest data, if a file is linked and allowed. A failure is shown, not thrown. */
export async function autoSave(data) {
  if (!handle || state.status !== 'on') return
  try {
    await write(data)
  } catch (error) {
    console.warn('Just-Tracker could not write to the linked file', error)
    setState({ status: 'failed' })
  }
}
