import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { emptyData } from './model.js'
import { update } from './reducer.js'
import { StoreContext } from './useStore.js'
import { useToday } from './useToday.js'

/** Loads the data once, hands it to the app, and saves every change. */
export function StoreProvider({ storage, demo = false, children }) {
  const [data, change] = useReducer(update, null)
  const dispatch = useCallback((action) => change({ ...action, at: Date.now() }), [])
  const [problem, setProblem] = useState(null)
  const today = useToday()
  const mayWrite = useRef(false)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      try {
        const found = await storage.load()
        if (!mounted) return
        mayWrite.current = true
        dispatch({ type: 'replace', data: found })
      } catch (error) {
        if (!mounted) return
        // What is stored may be fine and only unreadable right now. Start empty,
        // say so, and never write over it.
        console.error('Just-Tracker could not read its saved data', error)
        mayWrite.current = false
        setProblem('load')
        dispatch({ type: 'replace', data: emptyData() })
      }
    }
    load()
    const stopListening = storage.onChange(load)
    return () => {
      mounted = false
      stopListening()
    }
  }, [storage, dispatch])

  useEffect(() => {
    if (!data || !mayWrite.current) return
    storage.save(data).then(
      () => setProblem(null),
      (error) => {
        console.error('Just-Tracker could not save', error)
        setProblem('save')
      },
    )
  }, [data, storage])

  // Ask the browser not to clear this data when the disk gets full.
  const hasGoals = Boolean(data?.goals.length)
  useEffect(() => {
    if (!hasGoals || demo) return
    navigator.storage?.persisted?.().then((kept) => kept || navigator.storage.persist())
  }, [hasGoals, demo])

  const value = useMemo(() => ({ data, dispatch, today, problem, demo }), [data, dispatch, today, problem, demo])
  if (!data) return null
  return <StoreContext value={value}>{children}</StoreContext>
}
