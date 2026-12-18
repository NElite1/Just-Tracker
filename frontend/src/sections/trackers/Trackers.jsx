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

const asks = (idea) => describeGoal({ unit: '', repeats: true, ...idea }, idea.number)

function Head({ title, Icon, children }) {
  return (
    <header className="tracker-head page-head">
      {Icon && (
        <span className="tracker-icon" aria-hidden="true">
          <Icon size={26} strokeWidth={1.75} />
        </span>
      )}
      <div>
        <h1 className="page-title">
          {title}
          <span className="tracker-state">Under development</span>
        </h1>
        <p className="page-lead">{children}</p>
      </div>
    </header>
  )
}

function AllTrackers() {
  return (
    <div className="page trackers">
      <Head title="Trackers">
        Five parts of life, each with its own tracker one day. Until they are ready, start with one of these goals: pick
        it, change what you like, and add it.
      </Head>
      <ul className="tracker-list">
        {TRACKERS.map(({ id, name, Icon, ideas }) => (
          <li key={id} className="tracker panel" data-area={id}>
            <Link className="tracker-link" to={`/trackers/${id}`}>
              <span className="tracker-icon" aria-hidden="true">
                <Icon size={24} strokeWidth={1.75} />
              </span>
              <span className="tracker-name">{name}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            <ul className="tracker-ideas" aria-label={`Goals for ${name}`}>
              {ideas.map((idea) => (
                <li key={idea.aim}>
                  <Link to="/plan" state={{ draft: idea }} title={`${idea.aim}, ${asks(idea)}`}>
                    <Plus size={15} aria-hidden="true" />
                    {idea.aim}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TrackerPage({ id, name, Icon, ideas }) {
  return (
    <div className="page trackers" data-area={id}>
      <Head title={name} Icon={Icon}>
        This tracker isn’t built yet, but ordinary goals can already do part of its job. Pick one to open it in Plan,
        change what you like, and add it.
      </Head>
      <ul className="idea-list panel">
        {ideas.map((idea) => (
          <li key={idea.aim}>
            <Link to="/plan" state={{ draft: idea }}>
              <span className="idea-text">
                <span className="idea-aim">{idea.aim}</span>
                <span className="idea-asks">{asks(idea)}</span>
              </span>
              <span className="idea-add">
                <Plus size={18} aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
