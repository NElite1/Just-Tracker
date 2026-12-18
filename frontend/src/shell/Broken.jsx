import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import './broken.css'

/** Shown instead of a blank page when something in the app fails. */
export function Broken() {
  const error = useRouteError()
  useEffect(() => console.error(error), [error])

  return (
    <main className="broken">
      <h1 className="page-title">Something went wrong on this page</h1>
      <p className="page-lead">Your saved data was not touched. Going back to Overview usually helps.</p>
      <button
        type="button"
        className="button button-main"
        onClick={() => {
          window.location.hash = '#/'
          window.location.reload()
        }}
      >
        Back to Overview
      </button>
    </main>
  )
}
