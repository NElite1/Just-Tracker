// The place of the user's data file, so that saving again replaces that file
// instead of leaving one more beside it. In the Android app the place is an
// address Android gave out, elsewhere the file's handle. It belongs to this
// device and is kept apart from the data, beside the linked file.

import { createStore, del, get, set } from 'idb-keyval'
import { useEffect, useSyncExternalStore } from 'react'
import { canPickFile, saveToPicked, writeTo } from '../lib/saveFile.js'
import { replaceOnAndroid, saveOnAndroid } from '../lib/saveOnAndroid.js'
import { platform } from '../shell/platform.js'

const KEY = 'saved-file'
let database = null
const store = () => (database ??= createStore('just-tracker-device', 'files'))

let place = null
const listeners = new Set()

function setPlace(next) {
  place = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Phone browsers, Firefox and Safari don't let a website touch a file it gave out before. */
export const canReplace = () => platform() === 'android' || canPickFile()

async function loadPlace() {
  const found = await get(KEY, store()).catch(() => null)
  if (found && !place) setPlace(found)
}

/** Whether the next save replaces a file. */
export function useHasPlace() {
  useEffect(() => {
    if (canReplace()) loadPlace()
  }, [])
  return useSyncExternalStore(subscribe, () => place !== null)
}

/** The next save asks for a place again. For when the data becomes something else than what that file holds. */
export async function forgetPlace() {
  setPlace(null)
  await del(KEY, store()).catch(() => {})
}

/** 'replaced', 'gone' when the file was moved or deleted, or 'cancelled' when the browser may not write to it. */
async function replace(file) {
  if (platform() === 'android') return (await replaceOnAndroid(place, file)) ? 'replaced' : 'gone'
  try {
    // After a restart the browser asks the user first.
    if ((await place.requestPermission({ mode: 'readwrite' })) !== 'granted') return 'cancelled'
    await place.getFile()
  } catch (error) {
    if (error.name === 'NotFoundError') return 'gone'
    throw error
  }
  await writeTo(place, file)
  return 'replaced'
}

/**
 * Saves the file, only where `canReplace`. `where`:
 * - 'same': replaces the file saved before. The first time it asks for a place.
 * - 'new': asks for a place, and replaces the file there from now on
 * - 'apart': asks for a place, for a copy that later saves leave alone
 * Gives back 'replaced', 'saved' or 'cancelled'.
 */
export async function saveInPlace(file, where) {
  if (where === 'same') {
    await loadPlace()
    const result = place ? await replace(file) : 'gone'
    if (result !== 'gone') return result
  }
  const picked = await (platform() === 'android' ? saveOnAndroid(file) : saveToPicked(file))
  if (!picked) return 'cancelled'
  if (where !== 'apart') {
    setPlace(picked)
    // If it can't be remembered, only the next start asks again.
    await set(KEY, picked, store()).catch(() => {})
  }
  return 'saved'
}
