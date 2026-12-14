import { X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ToastContext } from './useToast.js'
import './toast.css'

const STAY = 7000

/** Shows one short message at a time. It waits while the pointer or focus is on it. */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const [held, setHeld] = useState(false)

  const show = useCallback((message) => {
    setHeld(false)
    setToast({ ...message, key: crypto.getRandomValues(new Uint32Array(1))[0] })
  }, [])

  useEffect(() => {
    if (!toast || held) return
    const timer = setTimeout(() => setToast(null), STAY)
    return () => clearTimeout(timer)
  }, [toast, held])

  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-area" role="status">
        {toast && (
          <div
            key={toast.key}
            className="toast"
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
          >
            {toast.icon}
            <p>{toast.text}</p>
            {toast.action && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  setToast(null)
                  toast.action.onClick()
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button type="button" className="icon-button" aria-label="Close message" onClick={() => setToast(null)}>
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </ToastContext>
  )
}
