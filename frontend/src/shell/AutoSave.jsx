import { useEffect } from 'react'
import { autoSave, restoreLink, useLinkedFile } from '../data/linkedFile.js'
import { useStore } from '../data/useStore.js'

const WAIT = 2000

/** Writes every change to the linked file, a moment after typing stops. Draws nothing. */
export function AutoSave() {
  const { data, demo } = useStore()
  const { status } = useLinkedFile()

  useEffect(() => {
    if (!demo) restoreLink()
  }, [demo])

  useEffect(() => {
    if (demo || status !== 'on') return
    const timer = setTimeout(() => autoSave(data), WAIT)
    // Leaving the page doesn't wait for the timer.
    const flush = () => document.visibilityState === 'hidden' && autoSave(data)
    document.addEventListener('visibilitychange', flush)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', flush)
    }
  }, [data, status, demo])

  return null
}
