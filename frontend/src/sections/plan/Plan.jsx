import { ArrowLeft, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { createGoal, isOneDate } from '../../data/model.js'
import { useStore } from '../../data/useStore.js'
import { formatDate } from '../../lib/dates.js'
import { canMove, hasProgress, isPast, numberFor } from '../../lib/progress.js'
import { describeGoal } from '../../lib/text.js'
import { ConfirmDialog } from '../../ui/ConfirmDialog.jsx'
import { Segmented } from '../../ui/Segmented.jsx'
import { useToast } from '../../ui/useToast.js'
import { NARROW, useMedia } from '../../ui/useMedia.js'
import { GoalForm } from './GoalForm.jsx'
import { MoveAim } from './MoveAim.jsx'
import { PlanGroup } from './PlanGroup.jsx'
import { describeEnd, groupGoals, rangeNow } from './planGroups.js'
import { WeekBoard } from './WeekBoard.jsx'
import './plan.css'

const VIEW_OPTIONS = [
  { value: 'list', label: 'List' },
  { value: 'week', label: 'Week board' },
]

/**
 * Where goals are made and changed: every goal on one side, the form beside it.
 * In a narrow window there is room for one of them. The list comes first, and
 * the form opens over it for a new goal or a picked one.
 */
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

  const narrow = useMedia(NARROW)
  const toast = useToast()

  // "New goal" links bring a draft, and each one starts a fresh form. Opening
  // Plan again without one keeps what is being typed, and so does the narrow
  // window's own button, the only way back to a form that was left half written.
  const { draft, keep } = location.state ?? {}
  const [formKey, setFormKey] = useState(location.key)
  if (draft && !keep && formKey !== location.key) setFormKey(location.key)

  const { weekStart } = data.settings
  const goal = data.goals.find((item) => item.id === goalId)

  // Narrow: the list or the form. The other one is only hidden, so a goal that
  // is half written survives a look at the list, and the list keeps its place.
  // Opening another goal takes the form, and what was not added is gone.
  const formOpen = Boolean(goal || draft) || data.goals.length === 0
  const listTop = useRef(0)
  useLayoutEffect(() => {
    const main = document.getElementById('main')
    if (narrow && main) main.scrollTop = formOpen ? 0 : listTop.current
  }, [narrow, formOpen, goalId])
  // What was pressed is hidden now, so the keyboard goes on from what took its place.
  const shown = useRef(formOpen)
  useEffect(() => {
    if (shown.current === formOpen) return
    shown.current = formOpen
    if (!narrow) return
    const next = !formOpen ? '#main' : goalId ? '.plan-back' : '.goal-form input'
    document.querySelector(next)?.focus({ preventScroll: true })
  }, [narrow, formOpen, goalId])
  useEffect(() => {
    if (goalId && !narrow) formArea.current?.scrollIntoView({ block: 'nearest' })
  }, [goalId, narrow])

  if (goalId && !goal) return <Navigate to="/plan" replace />

  const numberNow = (item) => numberFor(item, rangeNow(item, today, weekStart))

  const add = (fields) => {
    const made = createGoal(fields)
    dispatch({ type: 'goal/add', goal: made })
    return made
  }

  const startAgain = () => {
    const { aim, period, unit, details, repeats, weekdays, times } = goal
    const number = numberNow(goal)
    const made = add({ aim, period, unit, details, repeats, weekdays, times, number, startsOn: today })
    navigate(listLink(`/plan/${made.id}`))
  }

  // On its own page the form has done its job once a goal is in. Beside the list it stays, ready for the next.
  const save = (fields) => {
    if (goal) dispatch({ type: 'goal/edit', id: goal.id, fields, today })
    else add(fields)
    if (goal || narrow) navigate(listLink('/plan'), { replace: narrow })
    if (goal || !narrow) return
    toast({
      text: `Added: ${fields.aim}`,
      action: {
        label: 'Add another',
        onClick: () => navigate(listLink('/plan'), { state: { draft: { period: fields.period } } }),
      },
    })
  }

  const move = (to) => dispatch({ type: 'goal/move', id: goal.id, to, today })

  const confirm = () => {
    if (asking === 'stop') dispatch({ type: 'goal/stop', id: goal.id, today })
    else dispatch({ type: 'goal/delete', id: goal.id })
    setAsking(null)
    navigate(listLink('/plan'))
  }

  const form = goal && isPast(goal, today, weekStart) ? (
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
      stays={!narrow}
      others={data.goals.filter(
        (item) => item.period === 'day' && item.id !== goal?.id && !isPast(item, today, weekStart),
      )}
      onSave={save}
      onMove={move}
      onStop={() => setAsking('stop')}
      onDelete={() => setAsking('delete')}
    />
  )

  return (
    <div className="page">
      {/* The list has the title, and it is hidden now. */}
      {narrow && formOpen && <h1 className="visually-hidden">Plan</h1>}
      <div className="plan">
        <div
          className="plan-list"
          hidden={narrow && formOpen}
          onClickCapture={() => {
            listTop.current = document.getElementById('main')?.scrollTop ?? 0
          }}
        >
          <header className="plan-head page-head">
            <h1 className="page-title">Plan</h1>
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
            {narrow && (
              <Link className="button button-main" to={listLink('/plan')} state={{ draft: {}, keep: true }}>
                <Plus size={17} aria-hidden="true" />
                New goal
              </Link>
            )}
          </header>
          {data.goals.length === 0 && (
            <p className="plan-empty">The goals you add are listed here. Add as many as you like.</p>
          )}
          {view === 'week' ? (
            <WeekBoard goals={data.goals} today={today} weekStart={weekStart} goalId={goalId} />
          ) : (
            groupGoals(data.goals, today, weekStart).map(({ key, name, goals }) => (
              <PlanGroup key={key} kind={key} name={name} goals={goals} goalId={goalId} />
            ))
          )}
        </div>

        <div className="plan-form panel" ref={formArea} hidden={narrow && !formOpen}>
          {narrow && data.goals.length > 0 && (
            <Link className="plan-back" to={listLink('/plan')}>
              <ArrowLeft size={17} aria-hidden="true" />
              All goals
            </Link>
          )}
          {form}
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
