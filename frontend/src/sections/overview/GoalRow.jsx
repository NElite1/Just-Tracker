import { Bell, Check } from 'lucide-react'
import { Link } from 'react-router'
import { isSimple, stepFor, toPercent } from '../../lib/progress.js'
import { describeGoal, formatNumber } from '../../lib/text.js'
import { GoalStepper } from '../../ui/GoalStepper.jsx'
import { Ring } from '../../ui/Ring.jsx'

const STATES = { idle: 'not started', progress: 'in progress', done: 'reached', missed: 'missed' }

/** One goal: its circle, what it asks for, and the controls to log progress. */
export function GoalRow({ goal, amount, number, share, state, dayAmount, large, onStep, onTotal }) {
  const simple = isSimple(goal, number)
  const step = stepFor(number)
  const percent = toPercent(share)
  // A weekly "once" done on Tuesday can only be taken back on Tuesday.
  const doneElsewhere = simple && state === 'done' && !dayAmount
  const toggle = () => onStep(dayAmount ? -dayAmount : 1)
  const checkText = state === 'done' ? 'Done' : 'Mark done'

  return (
    <li className="goal-row" data-state={state}>
      {/* A shortcut for the pointer. The buttons at the end do the same for everyone. */}
      <button
        type="button"
        className="goal-ring"
        tabIndex={-1}
        aria-hidden="true"
        disabled={doneElsewhere}
        title={simple ? (dayAmount ? 'Not done after all' : 'Mark as done') : `Add ${formatNumber(step)}`}
        onClick={simple ? toggle : () => onStep(step)}
      >
        <Ring share={share} state={state} size={large ? 54 : 46} />
      </button>

      <div>
        <Link className="goal-aim" to={`/plan/${goal.id}`}>
          {goal.aim}
        </Link>
        <p className="goal-asks">
          {state === 'missed' && <span className="goal-missed">Missed</span>}
          {goal.remindAt && (
            <span className="goal-time">
              <Bell size={13} aria-hidden="true" />
              <span className="visually-hidden">Reminder at </span>
              {goal.remindAt}
            </span>
          )}
          {describeGoal(goal, number)}
          <span className="visually-hidden">{`, ${percent}%, ${STATES[state]}`}</span>
        </p>
        {goal.details && <p className="goal-details">{goal.details}</p>}
      </div>

      {simple ? (
        <button
          type="button"
          className="button goal-check"
          aria-pressed={state === 'done'}
          aria-label={`${checkText}: ${goal.aim}`}
          disabled={doneElsewhere}
          title={doneElsewhere ? 'Done on another day. Pick that day to change it.' : undefined}
          onClick={toggle}
        >
          <Check size={16} aria-hidden="true" />
          {checkText}
        </button>
      ) : (
        <GoalStepper
          label={goal.aim}
          amount={amount}
          step={step}
          canLower={dayAmount > 0}
          onStep={onStep}
          onTotal={onTotal}
        />
      )}
    </li>
  )
}
