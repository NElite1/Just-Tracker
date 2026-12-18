import { useEffect, useMemo, useState } from 'react'
import { NARROW } from '../ui/useMedia.js'
import { readPreference, writePreference } from './preferences.js'

export const MIN_WIDTH = 200
export const MAX_WIDTH = 420
// Dragged narrower than this, a sidebar closes, as in VS Code.
const SNAP_WIDTH = 130

const clamp = (width) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)))
const isNarrow = () => window.matchMedia(NARROW).matches

/** As it was left in a wide window. In a narrow one a sidebar lies over the page, so there it starts closed. */
function initial(key, defaults) {
  const kept = readPreference(key, null)
  return {
    open: isNarrow() ? false : typeof kept?.open === 'boolean' ? kept.open : defaults.open,
    width: Number.isFinite(kept?.width) ? clamp(kept.width) : defaults.width,
  }
}

/**
 * Open or closed, and how wide. Remembered on this device, for wide windows only:
 * opening and closing it over the page of a phone is not a choice to keep.
 */
export function useSidebar(side, defaults) {
  const key = `sidebar-${side}`
  const [state, setState] = useState(() => initial(key, defaults))

  useEffect(() => {
    if (!isNarrow()) writePreference(key, state)
  }, [key, state])

  // A window made narrow, or a tablet turned upright: an open sidebar would suddenly
  // cover the page, so it closes. Made wide again, it is as it was left there.
  useEffect(() => {
    const list = window.matchMedia(NARROW)
    const onChange = () => setState(initial(key, defaults))
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [key, defaults])

  return useMemo(
    () => ({
      ...state,
      toggle: () => setState((now) => ({ ...now, open: !now.open })),
      close: () => setState((now) => ({ ...now, open: false })),
      reset: () => setState({ open: true, width: defaults.width }),
      nudge: (by) => setState((now) => ({ ...now, width: clamp(now.width + by) })),
      /** Follows the pointer while dragging. */
      dragTo: (width) =>
        setState((now) => (width < SNAP_WIDTH ? { ...now, open: false } : { open: true, width: clamp(width) })),
    }),
    [state, defaults.width],
  )
}
