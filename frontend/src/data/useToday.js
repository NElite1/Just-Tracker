import { useEffect, useState } from 'react'
import { todayKey } from '../lib/dates.js'

/** Today's date, which moves on by itself when the app stays open past midnight. */
export function useToday() {
  const [today, setToday] = useState(todayKey)

  useEffect(() => {
    let timer
    const refresh = () => {
      setToday(todayKey())
      clearTimeout(timer)
      const now = new Date()
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      timer = setTimeout(refresh, midnight - now + 500)
    }
    refresh()
    // A sleeping laptop can miss the timer, so look again when the app is shown.
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return today
}
