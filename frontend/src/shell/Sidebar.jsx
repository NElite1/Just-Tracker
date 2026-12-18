import { useRef } from 'react'
import { MAX_WIDTH, MIN_WIDTH } from './useSidebar.js'

/**
 * A side panel that can be hidden, dragged wider or narrower, and closed by
 * dragging it small. It stays mounted while hidden, so folders that were
 * opened in it are still open when it comes back. `onPick` hears when something
 * in it was chosen that leads somewhere, which opening a folder is not.
 */
export function Sidebar({ side, label, state, onPick, children }) {
  const panel = useRef(null)

  return (
    <aside
      ref={panel}
      id={`sidebar-${side}`}
      className={`sidebar sidebar-${side}`}
      style={{ width: state.width }}
      hidden={!state.open}
      aria-label={label}
    >
      <div
        className="sidebar-scroll"
        onClick={(event) => {
          if (event.target.closest('a, .sidebar-item:not([aria-expanded])')) onPick?.()
        }}
      >
        {children}
      </div>
      <Resizer side={side} label={label} state={state} panel={panel} />
    </aside>
  )
}

function Resizer({ side, label, state, panel }) {
  const startDrag = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    const box = panel.current.getBoundingClientRect()
    const edge = side === 'left' ? box.left : box.right
    const widthAt = (x) => (side === 'left' ? x - edge : edge - x)

    // Listening on the window keeps the drag alive after the panel has closed,
    // so moving back out opens it again.
    const move = (moveEvent) => state.dragTo(widthAt(moveEvent.clientX))
    const stop = () => {
      document.body.classList.remove('is-resizing')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
    document.body.classList.add('is-resizing')
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  const onKeyDown = (event) => {
    const outward = side === 'left' ? 'ArrowRight' : 'ArrowLeft'
    const inward = side === 'left' ? 'ArrowLeft' : 'ArrowRight'
    if (event.key === outward) state.nudge(16)
    else if (event.key === inward) state.nudge(-16)
    else if (event.key === 'Enter') state.close()
    else return
    event.preventDefault()
  }

  return (
    <div
      className="resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Width of ${label}`}
      aria-valuenow={state.width}
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={MAX_WIDTH}
      tabIndex={0}
      onPointerDown={startDrag}
      onDoubleClick={state.reset}
      onKeyDown={onKeyDown}
    />
  )
}
