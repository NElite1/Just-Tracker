import { Bell, Check } from 'lucide-react'
import { Link } from 'react-router'
import { isSimple, stepFor, toPercent } from '../../lib/progress.js'
import { describeGoal, formatNumber } from '../../lib/text.js'
import { GoalStepper } from '../../ui/GoalStepper.jsx'
import { Lane } from '../../ui/Lane.jsx'
import { Mark } from '../../ui/Mark.jsx'

const STATES = { idle: 'not started', progress: 'in progress', done: 'reached', missed: 'missed' }

/** One goal as a lane that fills: how far it has come, what it asks for, and the controls to log progress. */
export function GoalRow({ goal, amount, number, share, state, now, behind, dayAmount, onStep, onTotal }) {
  const simple = isSimple(goal, number)
  const step = stepFor(number)
  const percent = toPercent(share)
  // A weekly "once" done on Tuesday can only be taken back on Tuesday.
  const doneElsewhere = simple && state === 'done' && !dayAmount
  const toggle = () => onStep(dayAmount ? -dayAmount : 1)
  const checkText = state === 'done' ? 'Done' : 'Mark done'

  return (
    <li className="goal-row lane" data-state={state}>
      <Lane share={share} now={now} behind={behind} />

      {/* A shortcut for the pointer. The buttons at the end do the same for everyone. */}
      <button
        type="button"
        className="goal-mark"
        tabIndex={-1}
        aria-hidden="true"
        disabled={doneElsewhere}
        title={simple ? (dayAmount ? 'Not done after all' : 'Mark as done') : `Add ${formatNumber(step)}`}
        // Pressing it leaves the focus where it was, as nothing here can hold it.
        onMouseDown={(event) => event.preventDefault()}
        onClick={simple ? toggle : () => onStep(step)}
      >
        <Mark share={share} state={state} simple={simple} />
      </button>

      <div className="goal-text">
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
          <span className="visually-hidden">{`, ${percent}%, ${STATES[state]}${behind ? ', behind so far' : ''}`}</span>
        </p>
        {goal.details && <p className="goal-details">{goal.details}</p>}
      </div>

      {simple ? (
        <button
          type="button"
          className="button goal-check"
          data-done={state === 'done' || undefined}
          aria-label={`${checkText}: ${goal.aim}${state === 'done' && !doneElsewhere ? ', press to take it back' : ''}`}
          disabled={doneElsewhere}
          title={doneElsewhere ? 'Done on another day. Pick that day to change it.' : undefined}
          onClick={toggle}
        >
          <Check size={17} strokeWidth={2.5} aria-hidden="true" />
          <span>{checkText}</span>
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
