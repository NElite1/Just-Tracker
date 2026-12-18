import { useSyncExternalStore } from 'react'

/**
 * Whether a media query matches right now. For the few places where a phone
 * gets another order or another page, not just other sizes: there the order in
 * the document has to change too, or the Tab key would jump around.
 */
export function useMedia(query) {
  return useSyncExternalStore(
    (listener) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', listener)
      return () => list.removeEventListener('change', listener)
    },
    () => window.matchMedia(query).matches,
  )
}

// Up to here Overview is one column, even with the left sidebar open.
export const ONE_COLUMN = '(max-width: 1103px)'
// The same width at which the sidebars lie over the page, see shell.css.
export const NARROW = '(max-width: 900px)'
