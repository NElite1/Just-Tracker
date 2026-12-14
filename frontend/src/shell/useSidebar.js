import { useEffect, useMemo, useState } from 'react'
import { readPreference, writePreference } from './preferences.js'

export const MIN_WIDTH = 200
export const MAX_WIDTH = 420
// Dragged narrower than this, a sidebar closes, as in VS Code.
const SNAP_WIDTH = 130

const clamp = (width) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)))

/** Open or closed, and how wide. Remembered on this device. */
export function useSidebar(side, defaults) {
  const [state, setState] = useState(() => {
    const kept = readPreference(`sidebar-${side}`, null)
    return {
      open: typeof kept?.open === 'boolean' ? kept.open : defaults.open,
      width: Number.isFinite(kept?.width) ? clamp(kept.width) : defaults.width,
    }
  })

  useEffect(() => writePreference(`sidebar-${side}`, state), [side, state])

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
