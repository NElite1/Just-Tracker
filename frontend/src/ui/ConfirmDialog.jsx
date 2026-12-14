import { useEffect, useRef } from 'react'
import './dialog.css'

/** Asks before something that can't be undone. Escape and Cancel both back out. */
export function ConfirmDialog({
  open,
  title,
  action,
  cancel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
  children,
}) {
  const dialog = useRef(null)

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal()
    if (!open && dialog.current.open) dialog.current.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
    >
      {open && (
        <>
          <h2>{title}</h2>
          <div className="dialog-body">{children}</div>
          <div className="button-row dialog-buttons">
            <button type="button" className="button" onClick={onCancel}>
              {cancel}
            </button>
            <button
              type="button"
              className={`button ${danger ? 'button-danger-main' : 'button-main'}`}
              onClick={onConfirm}
            >
              {action}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}
