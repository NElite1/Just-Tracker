import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from '../data/useStore.js'
import { waitFrom } from '../reminders/due.js'
import { notifier, onPressed } from '../reminders/notifier.js'
import { loadDevice, useDevice, useNotifyState } from '../reminders/useDevice.js'
import { wake } from '../reminders/wake.js'

// Quick taps on "+" change the Today notification once, not each time.
const SETTLE = 600

/** Rings reminders and keeps the Today notification right while the app is open. Draws nothing. */
export function Ringer() {
  const { data, demo, problem } = useStore()
  const device = useDevice()
  const ready = useNotifyState() === 'ready'
  const navigate = useNavigate()
  const latest = useRef(data)
  // Data that could not be read looks like an empty plan, and that is not what to say.
  const active = Boolean(device?.on) && ready && !demo && problem !== 'load'

  useEffect(() => {
    if (!demo) loadDevice()
  }, [demo])

  // A notification was pressed while the app was open.
  useEffect(() => {
    if (demo) return
    return onPressed((page) => navigate(page.slice(1)))
  }, [demo, navigate])

  const check = useRef(() => {})
  useEffect(() => {
    if (!active) return
    let timer
    let stopped = false
    check.current = async () => {
      clearTimeout(timer)
      const inView = document.visibilityState === 'visible' && document.hasFocus()
      try {
        const registration = await notifier()
        if (!stopped) await wake({ registration, data: latest.current, inView })
      } catch (error) {
        console.warn('Just-Tracker could not ring', error)
      }
      clearTimeout(timer)
      if (!stopped) timer = setTimeout(check.current, waitFrom(new Date(), latest.current))
    }
    // Right away when the app is left, as a phone may pause it at any moment.
    const now = () => check.current()
    now()
    document.addEventListener('visibilitychange', now)
    return () => {
      stopped = true
      check.current = () => {}
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', now)
    }
  }, [active])

  useEffect(() => {
    latest.current = data
    const timer = setTimeout(() => check.current(), SETTLE)
    return () => clearTimeout(timer)
  }, [data, device])

  return null
}
