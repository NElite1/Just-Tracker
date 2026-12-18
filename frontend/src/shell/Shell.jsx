import { RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useMatches } from 'react-router'
import { useStore } from '../data/useStore.js'
import { isEmptyData } from '../sections/profile/OpenFile.jsx'
import { SyncDialog } from '../sync/SyncDialog.jsx'
import { ToastProvider } from '../ui/ToastProvider.jsx'
import { NARROW } from '../ui/useMedia.js'
import { AutoSave } from './AutoSave.jsx'
import { FileInbox } from './FileInbox.jsx'
import { Navbar } from './Navbar.jsx'
import { readPreference, writePreference } from './preferences.js'
import { Ringer } from './Ringer.jsx'
import { Settings } from './Settings.jsx'
import { Sidebar } from './Sidebar.jsx'
import { useSidebar } from './useSidebar.js'
import { useUpdateReady } from './update.js'
import { Welcome } from './Welcome.jsx'
import './shell.css'

// In a narrow window an open sidebar covers the page, so there it starts hidden.
const LEFT = { open: window.innerWidth > 900, width: 248 }
const RIGHT = { open: false, width: 296 }

const PROBLEMS = {
  save: 'Your changes are not being saved. The disk may be full, or this browser is blocking storage. Save a copy in Profile so nothing is lost.',
  load: 'Your saved data could not be read, so the app opened empty and will not save anything. Your data was not changed. Reload the page to try again.',
}

/** Everything around the page: navbar on top, a sidebar on each side. */
export function Shell() {
  const { data, demo, problem } = useStore()
  const updateReady = useUpdateReady()
  const [welcomed, setWelcomed] = useState(() => readPreference('welcome-done', false))
  // A device with nothing on it starts with Welcome. Not when its data can't be
  // read or saved: then the warning about that must be seen first.
  const needsWelcome = !demo && !welcomed && !problem && isEmptyData(data)
  const finishWelcome = () => {
    writePreference('welcome-done', true)
    setWelcomed(true)
  }
  const { pathname } = useLocation()
  const section = useMatches().findLast((match) => match.handle)?.handle
  const left = useSidebar('left', LEFT)
  const right = useSidebar('right', RIGHT)
  const main = useRef(null)

  useEffect(() => {
    const onKeyDown = (event) => {
      // The key's position, not its letter, so it also works on a Cyrillic layout.
      if (event.code !== 'KeyB' || event.shiftKey || !(event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      if (event.altKey) right.toggle()
      else left.toggle()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [left, right])

  const sectionPath = pathname.split('/')[1]
  useEffect(() => {
    if (!main.current) return
    main.current.scrollTop = 0
    // So Page Down and Tab work on the new page right away. A page that has
    // already put the cursor in a field keeps it.
    if (!main.current.contains(document.activeElement)) main.current.focus({ preventScroll: true })
  }, [sectionPath, needsWelcome])

  // In a narrow window the sidebar lies over the page it just led to.
  const uncoverPage = () => {
    if (!window.matchMedia(NARROW).matches) return
    left.close()
    main.current?.focus({ preventScroll: true })
  }

  const { Nav, title } = section
  if (needsWelcome) {
    return (
      <ToastProvider>
        <title>Welcome | Just-Tracker</title>
        {/* Same place and key as below: a sync that fills this device goes on when Welcome gives way to the app. */}
        <SyncDialog key="sync" onFilled={finishWelcome} />
        <Welcome onDone={finishWelcome} />
        <FileInbox onOpened={finishWelcome} />
      </ToastProvider>
    )
  }

  return (
    <ToastProvider>
      <title>{`${title} | Just-Tracker`}</title>
      <SyncDialog key="sync" onFilled={finishWelcome} />
      <FileInbox onOpened={finishWelcome} />
      <AutoSave />
      <Ringer />
      <div className="shell">
        <a
          className="skip-link"
          href="#main"
          onClick={(event) => {
            event.preventDefault()
            main.current.focus()
          }}
        >
          Skip to the page
        </a>
        <Navbar left={left} right={right} />
        {problem && (
          <p className="problem" role="alert">
            <TriangleAlert size={18} aria-hidden="true" />
            {PROBLEMS[problem]}
          </p>
        )}
        {updateReady && (
          <p className="update-ready" role="status">
            <RefreshCw size={16} aria-hidden="true" />
            A new version of Just-Tracker is ready.
            <button type="button" className="button" onClick={() => window.location.reload()}>
              Reload
            </button>
          </p>
        )}
        <div className="shell-body">
          <Sidebar side="left" label={`${title} sidebar`} state={left} onPick={uncoverPage}>
            <Nav />
          </Sidebar>
          {(left.open || right.open) && (
            // In a narrow window the sidebars lie over the page: a tap beside one closes it.
            <div
              className="sidebar-backdrop"
              aria-hidden="true"
              onClick={() => {
                if (left.open) left.close()
                if (right.open) right.close()
              }}
            />
          )}
          <main ref={main} id="main" className="shell-main" tabIndex={-1}>
            <Outlet />
          </main>
          <Sidebar side="right" label="Settings sidebar" state={right}>
            <Settings />
          </Sidebar>
        </div>
      </div>
    </ToastProvider>
  )
}
