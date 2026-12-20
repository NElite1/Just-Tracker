import { useEffect, useState } from 'react'

const MINUTE = 60_000
const clock = (date = new Date()) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

/** The time of day, "09:05". It moves on with each minute. */
export function useClock() {
  const [now, setNow] = useState(clock)

  useEffect(() => {
    let timer
    const refresh = () => {
      setNow(clock())
      clearTimeout(timer)
      timer = setTimeout(refresh, MINUTE - (Date.now() % MINUTE) + 50)
    }
    refresh()
    // A phone that was away or a laptop that slept can miss the timer.
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return now
}
