// Installing the app from its own button. Chrome, Edge and Android hand the page
// an install prompt it may show later; Safari on iPhone and iPad installs only
// through Share > Add to Home Screen, so there the app explains the steps.

import { useSyncExternalStore } from 'react'

let prompt = null
let justInstalled = false
const listeners = new Set()
const notify = () => listeners.forEach((listener) => listener())

/** Call once, before React starts: browsers send their event early, and only once. */
export function listenForInstall(target = window) {
  target.addEventListener('beforeinstallprompt', (event) => {
    // Our own button instead of the browser's banner on Android.
    event.preventDefault()
    prompt = event
    notify()
  })
  target.addEventListener('appinstalled', () => {
    prompt = null
    justInstalled = true
    notify()
  })
}

/** The app already runs in its own window, from the home screen or the dock. */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

// iPadOS says it is a Mac, but a Mac has no touch screen.
const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** installed, ready (the browser can show its prompt), ios (steps by hand) or none. */
export function installState() {
  if (justInstalled || isStandalone()) return 'installed'
  if (prompt) return 'ready'
  if (isApple()) return 'ios'
  return 'none'
}

/** Shows the browser's own install question. A prompt works once, so it is dropped after. */
export async function install() {
  if (!prompt) return 'unavailable'
  const asked = prompt
  prompt = null
  await asked.prompt()
  const { outcome } = await asked.userChoice
  notify()
  return outcome
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useInstallState = () => useSyncExternalStore(subscribe, installState)

/** Only for tests: forget what earlier events left behind. */
export function resetInstall() {
  prompt = null
  justInstalled = false
  notify()
}
