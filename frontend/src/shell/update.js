// A new version of the app has arrived while the user was busy. It is not
// forced on them: the app says so and reloads when they choose.

import { useSyncExternalStore } from 'react'

let ready = false
const listeners = new Set()

export function markUpdateReady() {
  ready = true
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useUpdateReady = () => useSyncExternalStore(subscribe, () => ready)

/** Only for tests. */
export function resetUpdate() {
  ready = false
}
