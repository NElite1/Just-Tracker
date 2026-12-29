// Where the app runs. The same code is the website, the Android app (see the
// android folder) and the Windows and Linux app (see the desktop folder).

import { Capacitor } from '@capacitor/core'

/** web (a browser, also when installed from it), android or desktop. */
export function platform() {
  // Only desktop/main.js serves pages at such an address.
  if (window.location.protocol === 'app:') return 'desktop'
  return Capacitor.getPlatform() === 'android' ? 'android' : 'web'
}

export const isNative = () => platform() !== 'web'

/** The system of this device, as far as an app exists for it: android, windows, linux or null. */
export function system({ userAgent } = navigator) {
  if (/Android/.test(userAgent)) return 'android'
  if (/Windows/.test(userAgent)) return 'windows'
  return /Linux/.test(userAgent) ? 'linux' : null
}
