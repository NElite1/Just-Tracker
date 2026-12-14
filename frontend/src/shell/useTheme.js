import { useSyncExternalStore } from 'react'
import { readPreference, writePreference } from './preferences.js'

// index.html sets the theme before the first paint with the same rules, so the
// page never flashes in the wrong one.

const THEMES = ['system', 'day', 'night']
const systemIsNight = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set()

let choice = readPreference('theme', 'system')
if (!THEMES.includes(choice)) choice = 'system'

const resolve = () => (choice === 'system' ? (systemIsNight.matches ? 'night' : 'day') : choice)

function apply() {
  document.documentElement.dataset.theme = resolve()
  for (const listener of listeners) listener()
}

systemIsNight.addEventListener('change', apply)
apply()

export function setTheme(next) {
  choice = next
  writePreference('theme', next)
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // A short cross-fade, where the browser can do it.
  if (document.startViewTransition && !calm) document.startViewTransition(apply)
  else apply()
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** `choice` is what the user picked, `theme` is what that means right now. */
export function useTheme() {
  return {
    choice: useSyncExternalStore(subscribe, () => choice),
    theme: useSyncExternalStore(subscribe, resolve),
    setTheme,
  }
}
