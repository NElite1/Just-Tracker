import { CircleCheck, Pencil, PenLine, Plus } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { formatDate, formatMonth, fromKey, weekdayName } from '../../lib/dates.js'
import { countDays, firstDay, isSimple } from '../../lib/progress.js'
import { formatNumber, plural } from '../../lib/text.js'
import { ConfirmDialog } from '../../ui/ConfirmDialog.jsx'
import { StoryForm } from './StoryForm.jsx'
import { useTimeline } from './useTimeline.js'
import './achievements.css'

/** The user's own story: what they wrote down and what they reached, newest first. */
export function Achievements() {
  const { data, dispatch, today } = useStore()
  const { months, reachedCount } = useTimeline()
  const location = useLocation()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  // A new story arrives with the address, so "Write the story" works from any page.
  const draft = location.state?.draft
  const write = (next) => {
    navigate('/achievements', { replace: true, state: { draft: next } })
    document.getElementById('main')?.scrollTo?.({ top: 0 })
  }
  const closeDraft = () => navigate('/achievements', { replace: true, state: null })
  // One form at a time. Opening a second one would throw the first away.
  const isWriting = Boolean(draft || editing)

  const { active } = countDays(data.goals, data.log)

  return (
    <div className="page achievements">
      <header className="achievements-head">
        <div>
          <h1 className="page-title">Achievements</h1>
          {active > 0 && (
            <p className="page-lead">
              Since {formatDate(firstDay(data.goals, data.log))} you made progress on {plural(active, 'day')}
              {reachedCount > 0 && ` and reached ${plural(reachedCount, 'goal')} for a week, month or year`}.
            </p>
          )}
        </div>
        {!isWriting && (
          <button type="button" className="button button-main" onClick={() => write({ date: today })}>
            <Plus size={16} aria-hidden="true" />
            New story
          </button>
        )}
      </header>

      {draft && (
        <StoryForm
          key={location.key}
          draft={draft}
          today={today}
          onCancel={closeDraft}
          onSave={(story, photos) => {
            dispatch({ type: 'story/save', story, photos })
            closeDraft()
          }}
        />
      )}

      {months.length === 0 && !draft && (
        <p className="achievements-empty">
          Nothing here yet, and that is fine. Week, month and year goals show up here by themselves once you reach them.
          You can also write down anything else you are proud of, with photos.
        </p>
      )}

      {months.map((month) => (
        <section
          key={month.key}
          id={`month-${month.key}`}
          className="timeline-month"
          aria-labelledby={`title-${month.key}`}
        >
          <h2 id={`title-${month.key}`}>{formatMonth(`${month.key}-01`)}</h2>

          {month.stories.map((story) => (
            <article key={story.id} className="timeline-row">
              <p className="story-date">
                <span aria-hidden="true">
                  <strong>{fromKey(story.date).getDate()}</strong> {weekdayName(story.date)}
                </span>
                <span className="visually-hidden">{formatDate(story.date)}</span>
              </p>
              {editing === story.id ? (
                <StoryForm
                  story={story}
                  kept={data.photos}
                  today={today}
                  onCancel={() => setEditing(null)}
                  onDelete={() => setDeleting(story)}
                  onSave={(next, photos) => {
                    dispatch({ type: 'story/save', story: next, photos })
                    setEditing(null)
                  }}
                />
              ) : (
                <Story story={story} photos={data.photos} onEdit={isWriting ? null : () => setEditing(story.id)} />
              )}
            </article>
          ))}

          {month.reached.length > 0 && (
            <div className="timeline-row reached">
              <h3>Goals reached</h3>
              <ul>
                {month.reached.map((entry) => (
                  <li key={entry.goal.id}>
                    <CircleCheck size={18} aria-hidden="true" />
                    <p>
                      <span className="reached-aim">{entry.goal.aim}</span>
                      <span className="reached-how">{howMuch(entry)}</span>
                    </p>
                    {!isWriting && (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Write the story of “${entry.goal.aim}”`}
                        title="Write the story"
                        onClick={() => write(draftFor(entry))}
                      >
                        <PenLine size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this story?"
        action="Delete story"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          dispatch({ type: 'story/delete', id: deleting.id })
          setDeleting(null)
          setEditing(null)
        }}
      >
        <p>“{deleting?.title}” and its photos will be removed. This can’t be undone.</p>
      </ConfirmDialog>
    </div>
  )
}

/** "9 times in 3 weeks", "300 dollars in one month". A plain "once" needs no numbers. */
function howMuch({ goal, times }) {
  const often = times.length
  const periods = often === 1 ? `one ${goal.period}` : plural(often, goal.period)
  if (isSimple(goal, times[0].number)) return often === 1 ? 'Done' : `Kept for ${periods}`
  const total = times.reduce((sum, time) => sum + time.amount, 0)
  return `${formatNumber(total)} ${goal.unit || 'times'} in ${periods}`
}

/** A story about the latest time this goal was reached. */
const draftFor = ({ goal, times: [latest] }) => ({
  title: goal.aim,
  date: latest.date,
  goal: { id: goal.id, aim: goal.aim, start: latest.range.start },
})

function Story({ story, photos, onEdit }) {
  return (
    <div className="story">
      <header>
        <h3>{story.title}</h3>
        {onEdit && (
          <button
            type="button"
            className="icon-button"
            aria-label={`Change “${story.title}”`}
            title="Change"
            onClick={onEdit}
          >
            <Pencil size={16} />
          </button>
        )}
      </header>
      {story.goal && (
        <p className="story-goal">
          <CircleCheck size={16} aria-hidden="true" />
          {story.goal.aim === story.title ? 'Goal reached' : `Goal reached: ${story.goal.aim}`}
        </p>
      )}
      {story.text && <p className="story-text">{story.text}</p>}
      {story.photoIds.length > 0 && (
        <div className="story-photos" data-count={Math.min(story.photoIds.length, 3)}>
          {story.photoIds.map((id, index) => (
            <img key={id} src={photos[id]} alt={`${story.title}, photo ${index + 1}`} />
          ))}
        </div>
      )}
    </div>
  )
}
