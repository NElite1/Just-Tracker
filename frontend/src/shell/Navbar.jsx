import {
  Bell,
  ChartNoAxesColumn,
  LayoutGrid,
  Moon,
  PanelLeft,
  PanelRight,
  Sun,
  Target,
  Trophy,
  UserRound,
} from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { useStore } from '../data/useStore.js'
import { InstallButton } from './InstallButton.jsx'
import { Logo } from './Logo.jsx'
import { useTheme } from './useTheme.js'

const SECTIONS = [
  { to: '/', label: 'Overview', Icon: LayoutGrid },
  { to: '/plan', label: 'Plan', Icon: Target },
  { to: '/trackers', label: 'Trackers', Icon: ChartNoAxesColumn },
  { to: '/achievements', label: 'Achievements', Icon: Trophy },
  { to: '/profile', label: 'Profile', Icon: UserRound },
]

export function Navbar({ left, right }) {
  const { demo } = useStore()
  const { theme, setTheme } = useTheme()
  const other = theme === 'night' ? 'day' : 'night'

  return (
    <header className="navbar">
      {/* As wide as the left sidebar, so the tabs line up with the page. */}
      <div className="navbar-brand" style={left.open ? { '--brand-width': `${left.width}px` } : undefined}>
        <button
          type="button"
          className="icon-button"
          onClick={left.toggle}
          aria-expanded={left.open}
          aria-controls="sidebar-left"
          aria-label="Section sidebar"
          title={`${left.open ? 'Hide' : 'Show'} section sidebar (Ctrl+B)`}
        >
          <PanelLeft size={18} />
        </button>
        <Link to="/" className="navbar-home" aria-label="Just-Tracker, go to Overview">
          <Logo />
        </Link>
      </div>

      <nav className="tabs" aria-label="Sections">
        {SECTIONS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className="tab">
            <Icon size={16} aria-hidden="true" />
            <span className="tab-label">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="navbar-end">
        <InstallButton className="navbar-install" label="Install" />
        {demo && (
          <p className="demo-badge">
            Demo<span className="demo-badge-more">, nothing is saved</span>
            <a href={window.location.pathname}>Leave</a>
          </p>
        )}
        <NavLink to="/reminders" className="icon-button" aria-label="Reminders" title="Reminders">
          <Bell size={18} />
        </NavLink>
        <button
          type="button"
          className="icon-button"
          onClick={() => setTheme(other)}
          aria-label={`Switch to ${other} mode`}
          title={`Switch to ${other} mode`}
        >
          {theme === 'night' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={right.toggle}
          aria-expanded={right.open}
          aria-controls="sidebar-right"
          aria-label="Settings sidebar"
          title={`${right.open ? 'Hide' : 'Show'} settings (Ctrl+Alt+B)`}
        >
          <PanelRight size={18} />
        </button>
      </div>
    </header>
  )
}
