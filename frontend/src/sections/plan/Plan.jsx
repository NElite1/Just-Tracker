import { RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { createGoal } from '../../data/model.js'
import { useStore } from '../../data/useStore.js'
import { formatDate, rangeOf } from '../../lib/dates.js'
import { hasProgress, isPast, numberFor, progressOf } from '../../lib/progress.js'
import { describeGoal } from '../../lib/text.js'
import { ConfirmDialog } from '../../ui/ConfirmDialog.jsx'
import { Ring } from '../../ui/Ring.jsx'
import { GoalForm } from './GoalForm.jsx'
import { describeEnd, groupGoals } from './planGroups.js'
import './plan.css'

/** Where goals are made and changed: the form on one side, every goal on the other. */
export function Plan() {
  const { data, dispatch, today } = useStore()
  const { goalId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const formArea = useRef(null)
  const [asking, setAsking] = useState(null)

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

  const add = (fields) => {
    const made = createGoal(fields)
    dispatch({ type: 'goal/add', goal: made })
    return made
  }

  const startAgain = () => {
    const { aim, period, unit, details, repeats } = goal
    const made = add({ aim, period, unit, details, repeats, number: numberNow(goal), startsOn: today })
    navigate(`/plan/${made.id}`)
  }

  const confirm = () => {
    if (asking === 'stop') dispatch({ type: 'goal/stop', id: goal.id, today })
    else dispatch({ type: 'goal/delete', id: goal.id })
    setAsking(null)
    navigate('/plan')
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
              onStartAgain={startAgain}
              onDelete={() => setAsking('delete')}
            />
          ) : (
            <GoalForm
              key={goal?.id ?? formKey}
              goal={goal}
              number={goal && numberNow(goal)}
              draft={draft}
              today={today}
              locked={Boolean(goal) && hasProgress(goal.id, data.log)}
              onSave={(fields) => {
                if (!goal) return add(fields)
                dispatch({ type: 'goal/edit', id: goal.id, fields, today })
                navigate('/plan')
              }}
              onStop={() => setAsking('stop')}
              onDelete={() => setAsking('delete')}
            />
          )}
        </div>

        <div className="plan-list">
          {data.goals.length === 0 && (
            <p className="plan-empty">The goals you add are listed here. Add as many as you like.</p>
          )}
          {groupGoals(data.goals, today, weekStart).map((group) => (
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
                        <span className="plan-item-asks">
                          {describeGoal(item, numberNow(item))}
                          {group.key === 'past'
                            ? `, ${describeEnd(item, data.log, today, weekStart)}`
                            : item.startsOn > today && `, from ${formatDate(item.startsOn)}`}
                        </span>
                        {item.details && <span className="plan-item-details">{item.details}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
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

function PastGoal({ goal, number, end, onStartAgain, onDelete }) {
  return (
    <section className="goal-form" aria-labelledby="past-goal">
      <h2 id="past-goal">{goal.aim}</h2>
      <p className="past-goal-facts">
        {describeGoal(goal, number)}
        {goal.repeats && `, since ${formatDate(goal.startsOn)}`}
        <br />
        {end[0].toUpperCase() + end.slice(1)}
      </p>
      {goal.details && <p>{goal.details}</p>}
      <div className="button-row">
        <button type="button" className="button button-main" onClick={onStartAgain}>
          <RotateCcw size={16} aria-hidden="true" />
          Start again
        </button>
        <Link className="button" to="/plan">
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
