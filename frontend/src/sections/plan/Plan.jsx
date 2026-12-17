import { RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { createGoal, isOneDate } from '../../data/model.js'
import { useStore } from '../../data/useStore.js'
import { formatDate, rangeOf } from '../../lib/dates.js'
import { canMove, hasProgress, isPast, numberFor, progressOf } from '../../lib/progress.js'
import { describeGoal } from '../../lib/text.js'
import { ConfirmDialog } from '../../ui/ConfirmDialog.jsx'
import { Ring } from '../../ui/Ring.jsx'
import { Segmented } from '../../ui/Segmented.jsx'
import { GoalForm } from './GoalForm.jsx'
import { MoveAim } from './MoveAim.jsx'
import { describeEnd, groupGoals } from './planGroups.js'
import { WeekBoard } from './WeekBoard.jsx'
import './plan.css'

const VIEW_OPTIONS = [
  { value: 'list', label: 'List' },
  { value: 'week', label: 'Week board' },
]

/** Where goals are made and changed: the form on one side, every goal on the other. */
export function Plan() {
  const { data, dispatch, today } = useStore()
  const { goalId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const formArea = useRef(null)
  const [asking, setAsking] = useState(null)
  // List or week board, kept in the address like the overview's day: #/plan?view=week
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'week' ? 'week' : 'list'
  const listLink = (to) => (view === 'week' ? `${to}?view=week` : to)

  // In a narrow window the form sits above the list the goal was picked from.
  useEffect(() => {
    if (goalId) formArea.current?.scrollIntoView({ block: 'nearest' })
  }, [goalId])

  // "New goal" links bring a draft, and each one starts a fresh form. Opening
  // Plan again without one keeps what is being typed.
  const draft = location.state?.draft
  const [formKey, setFormKey] = useState(location.key)
  if (draft && formKey !== location.key) setFormKey(location.key)

  const { weekStart } = data.settings
  const goal = data.goals.find((item) => item.id === goalId)
  if (goalId && !goal) return <Navigate to="/plan" replace />

  /** The period to show for a goal: the current one, or its own if that is ahead or behind. */
  const rangeNow = (item) =>
    rangeOf(item.period, !item.repeats || item.startsOn > today ? item.startsOn : today, weekStart)
  const numberNow = (item) => numberFor(item, rangeNow(item))

  /** "20 pages a day, from 1 January 2027", "on 16 December 2026, moved from 15 December 2026". */
  const asksOf = (item, groupKey) => {
    // A past one-date aim: how it ended already names its date.
    const parts = groupKey === 'past' && isOneDate(item) ? [] : [describeGoal(item, numberNow(item))]
    if (groupKey === 'past') parts.push(describeEnd(item, data.log, today, weekStart))
    else if (item.startsOn > today && !isOneDate(item)) parts.push(`from ${formatDate(item.startsOn)}`)
    if (item.remindAt && groupKey !== 'past') parts.push(`at ${item.remindAt}`)
    if (item.movedFrom) parts.push(`moved from ${formatDate(item.movedFrom)}`)
    return parts.join(', ')
  }

  const add = (fields) => {
    const made = createGoal(fields)
    dispatch({ type: 'goal/add', goal: made })
    return made
  }

  const startAgain = () => {
    const { aim, period, unit, details, repeats, weekdays, remindAt } = goal
    const number = numberNow(goal)
    const made = add({ aim, period, unit, details, repeats, weekdays, remindAt, number, startsOn: today })
    navigate(listLink(`/plan/${made.id}`))
  }

  const move = (to) => dispatch({ type: 'goal/move', id: goal.id, to, today })

  const confirm = () => {
    if (asking === 'stop') dispatch({ type: 'goal/stop', id: goal.id, today })
    else dispatch({ type: 'goal/delete', id: goal.id })
    setAsking(null)
    navigate(listLink('/plan'))
  }

  return (
    <div className="page">
      <h1 className="visually-hidden">Plan</h1>
      <div className="plan">
        <div className="plan-form" ref={formArea}>
          {goal && isPast(goal, today, weekStart) ? (
            <PastGoal
              goal={goal}
              number={numberNow(goal)}
              end={describeEnd(goal, data.log, today, weekStart)}
              today={today}
              closeTo={listLink('/plan')}
              onStartAgain={startAgain}
              onMove={move}
              onDelete={() => setAsking('delete')}
            />
          ) : (
            <GoalForm
              key={goal?.id ?? formKey}
              goal={goal}
              number={goal && numberNow(goal)}
              draft={draft}
              today={today}
              weekStart={weekStart}
              closeTo={listLink('/plan')}
              locked={Boolean(goal) && hasProgress(goal.id, data.log)}
              onSave={(fields) => {
                if (!goal) return add(fields)
                dispatch({ type: 'goal/edit', id: goal.id, fields, today })
                navigate(listLink('/plan'))
              }}
              onMove={move}
              onStop={() => setAsking('stop')}
              onDelete={() => setAsking('delete')}
            />
          )}
        </div>

        <div className="plan-list">
          {data.goals.length > 0 && (
            <div className="plan-view">
              <Segmented
                legend="Show goals as"
                name="view"
                options={VIEW_OPTIONS}
                value={view}
                onChange={(next) => setParams(next === 'week' ? { view: 'week' } : {}, { replace: true })}
              />
            </div>
          )}
          {data.goals.length === 0 && (
            <p className="plan-empty">The goals you add are listed here. Add as many as you like.</p>
          )}
          {view === 'week' ? (
            <WeekBoard goals={data.goals} today={today} weekStart={weekStart} goalId={goalId} />
          ) : (
            groupGoals(data.goals, today, weekStart).map((group) => (
              <section key={group.key} aria-labelledby={`plan-${group.key}`}>
                <h2 id={`plan-${group.key}`}>{group.name}</h2>
                <ul>
                  {group.goals.map((item) => (
                    <li key={item.id}>
                      <Link
                        className="plan-item"
                        to={`/plan/${item.id}`}
                        aria-current={item.id === goalId ? 'true' : undefined}
                      >
                        {group.key !== 'past' && (
                          <Ring {...progressOf(item, rangeNow(item), data.log, today)} size={40} />
                        )}
                        <span className="plan-item-text">
                          <span className="plan-item-aim">{item.aim}</span>
                          <span className="plan-item-asks">{asksOf(item, group.key)}</span>
                          {item.details && <span className="plan-item-details">{item.details}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(asking && goal)}
        title={asking === 'stop' ? `Stop “${goal?.aim}”?` : `Delete “${goal?.aim}”?`}
        action={asking === 'stop' ? 'Stop goal' : 'Delete goal'}
        danger={asking === 'delete'}
        onCancel={() => setAsking(null)}
        onConfirm={confirm}
      >
        {asking === 'stop' ? (
          <p>
            It leaves your lists from now on. Everything you did before stays in the year, and you can start it again.
          </p>
        ) : (
          <p>
            Its progress goes with it, so past days in the year can change color. To keep them as they are, stop the
            goal instead. This can’t be undone.
          </p>
        )}
      </ConfirmDialog>
    </div>
  )
}

function PastGoal({ goal, number, end, today, closeTo, onStartAgain, onMove, onDelete }) {
  // A one-date aim that was missed gets one move, not a fresh start: starting
  // it again every time would put it off forever.
  const oneDate = isOneDate(goal)
  const missed = oneDate && end.startsWith('missed')
  return (
    <section className="goal-form" aria-labelledby="past-goal">
      <h2 id="past-goal">{goal.aim}</h2>
      <p className="past-goal-facts">
        {!oneDate && (
          <>
            {describeGoal(goal, number)}
            {goal.repeats && `, since ${formatDate(goal.startsOn)}`}
            <br />
          </>
        )}
        {end[0].toUpperCase() + end.slice(1)}
        {goal.movedFrom && `, after a move from ${formatDate(goal.movedFrom)}`}
      </p>
      {goal.details && <p>{goal.details}</p>}
      {missed && canMove(goal) && (
        <div className="move-once">
          <p className="field-hint">Not done on its day. You may move it once, to today or a day ahead.</p>
          <MoveAim aim={goal.aim} today={today} onMove={onMove} />
        </div>
      )}
      <div className="button-row">
        {!missed && (
          <button type="button" className="button button-main" onClick={onStartAgain}>
            <RotateCcw size={16} aria-hidden="true" />
            Start again
          </button>
        )}
        <Link className="button" to={closeTo}>
          Close
        </Link>
        <button type="button" className="button button-quiet button-danger" onClick={onDelete}>
          <Trash2 size={16} aria-hidden="true" />
          Delete
        </button>
      </div>
    </section>
  )
}
