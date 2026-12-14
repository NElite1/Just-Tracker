import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { ConfirmDialog } from './ConfirmDialog.jsx'

/** Asks before a page with unsaved writing is left. `isUnsaved` is called at that moment. */
export function UnsavedGuard({ isUnsaved, what }) {
  const blocker = useBlocker(isUnsaved)

  // Closing the tab: here the browser asks, in its own words.
  useEffect(() => {
    const onBeforeUnload = (event) => {
      if (isUnsaved()) event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isUnsaved])

  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title={`Leave without saving the ${what}?`}
      action="Leave"
      cancel="Stay here"
      onCancel={() => blocker.reset()}
      onConfirm={() => blocker.proceed()}
    >
      <p>What you wrote on this page will be lost.</p>
    </ConfirmDialog>
  )
}
