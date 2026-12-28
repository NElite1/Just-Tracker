import { useCallback, useSyncExternalStore } from 'react'
import { readPreference, writePreference } from './preferences.js'

const listeners = new Set()
// Holds a choice only where the browser refuses to keep it, until the app closes.
const unkept = new Map()

function choose(name, value) {
  writePreference(name, value)
  if (readPreference(name, null) === value) unkept.delete(name)
  else unkept.set(name, value)
  for (const listener of listeners) listener()
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * One choice out of `options`, remembered on this device and the same wherever
 * it is used on the page. The first option is the default.
 */
export function usePreference(name, options) {
  const value = useSyncExternalStore(subscribe, () => {
    const kept = unkept.get(name) ?? readPreference(name, null)
    return options.includes(kept) ? kept : options[0]
  })
  return [value, useCallback((next) => choose(name, next), [name])]
}
