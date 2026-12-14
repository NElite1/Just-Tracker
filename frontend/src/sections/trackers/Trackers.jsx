import { ChevronRight, Plus } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { describeGoal } from '../../lib/text.js'
import { TRACKERS } from './trackers.js'
import './trackers.css'

export function Trackers() {
  const { trackerId } = useParams()
  if (!trackerId) return <AllTrackers />
  const tracker = TRACKERS.find((item) => item.id === trackerId)
  return tracker ? <TrackerPage {...tracker} /> : <Navigate to="/trackers" replace />
}

function Head({ title, children }) {
  return (
    <header>
      <h1 className="page-title tracker-title">
        {title}
        <span className="tracker-state">Under development</span>
      </h1>
      <p className="page-lead">{children}</p>
    </header>
  )
}

function AllTrackers() {
  return (
    <div className="page trackers">
      <Head title="Trackers">
        Five parts of life, each with its own tracker one day. Until they are ready, every page has a few goals you can
        start with now.
      </Head>
      <ul className="tracker-list">
        {TRACKERS.map(({ id, name, Icon, ideas }) => (
          <li key={id}>
            <Link to={`/trackers/${id}`}>
              <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              <span className="tracker-text">
                <span className="tracker-name">{name}</span>
                <span className="tracker-more">{ideas.map((idea) => idea.aim).join(' · ')}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TrackerPage({ name, ideas }) {
  return (
    <div className="page trackers">
      <Head title={name}>
        This tracker isn’t built yet, but ordinary goals can already do part of its job. Pick one to open it in Plan,
        change what you like, and add it.
      </Head>
      <ul className="tracker-list">
        {ideas.map((idea) => (
          <li key={idea.aim}>
            <Link to="/plan" state={{ draft: idea }}>
              <span className="tracker-text">
                <span className="tracker-name">{idea.aim}</span>
                <span className="tracker-more">{describeGoal({ unit: '', repeats: true, ...idea }, idea.number)}</span>
              </span>
              <Plus size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
