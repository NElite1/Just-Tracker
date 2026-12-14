import { TriangleAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Outlet, useLocation, useMatches } from 'react-router'
import { useStore } from '../data/useStore.js'
import { ToastProvider } from '../ui/ToastProvider.jsx'
import { Navbar } from './Navbar.jsx'
import { Settings } from './Settings.jsx'
import { Sidebar } from './Sidebar.jsx'
import { useSidebar } from './useSidebar.js'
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
  const { problem } = useStore()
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
    main.current.scrollTop = 0
    // So Page Down and Tab work on the new page right away. A page that has
    // already put the cursor in a field keeps it.
    if (!main.current.contains(document.activeElement)) main.current.focus({ preventScroll: true })
  }, [sectionPath])

  const { Nav, title } = section
  return (
    <ToastProvider>
      <title>{`${title} | Just-Tracker`}</title>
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
        <div className="shell-body">
          <Sidebar side="left" label={`${title} sidebar`} state={left}>
            <Nav />
          </Sidebar>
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
