import { CalendarClock, CircleMinus } from 'lucide-react'
import { Link } from 'react-router'
import { isOneDate } from '../../data/model.js'
import { useStore } from '../../data/useStore.js'
import { formatDate, placeIn, rangeOf } from '../../lib/dates.js'
import { appliesTo, isBehind, isSimple, numberFor, progressOf } from '../../lib/progress.js'
import { describeGoal } from '../../lib/text.js'
import { describeTimes } from '../../lib/times.js'
import { Lane, NowLabel } from '../../ui/Lane.jsx'
import { Mark } from '../../ui/Mark.jsx'
import { describeEnd, endOf, rangeNow } from './planGroups.js'
import { WeekDots } from './WeekDots.jsx'

const WITH_NOW = ['week', 'month', 'year']

/** The goals of one kind in the plan's list, such as all weekly ones. `goalId` is the one that is open. */
export function PlanGroup({ kind, name, goals, goalId }) {
  const { data, today } = useStore()
  const { weekStart } = data.settings
  const now = WITH_NOW.includes(kind) ? placeIn(rangeOf(kind, today, weekStart), today).share : null

  return (
    <section
      className="plan-group panel"
      data-period={kind === 'date' ? 'day' : kind}
      aria-labelledby={`plan-${kind}`}
    >
      <h2 id={`plan-${kind}`}>
        <span className="period-mark" aria-hidden="true" />
        {name}
      </h2>
      {now !== null && <NowLabel now={now} />}
      <ul>
        {goals.map((goal) => (
          <li key={goal.id}>
            <PlanItem goal={goal} kind={kind} current={goal.id === goalId} log={data.log} today={today} weekStart={weekStart} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function PlanItem({ goal, kind, current, log, today, weekStart }) {
  const past = kind === 'past'
  const range = rangeNow(goal, today, weekStart)
  const place = past ? null : placeIn(range, today)
  // No score for a stopped goal, nor for one that is not asked for today:
  // "every Tuesday" is not at 0% on a Friday.
  const due = range.start <= today && appliesTo(goal, range, log)
  const progress = past ? endOf(goal, log, today, weekStart) : due ? progressOf(goal, range, log, today) : null
  const Waiting = past ? CircleMinus : CalendarClock

  return (
    <Link
      className="plan-item lane"
      data-state={progress?.state ?? 'idle'}
      to={`/plan/${goal.id}`}
      aria-current={current ? 'true' : undefined}
    >
      {progress ? (
        <>
          <Lane share={progress.share} now={place?.share} behind={isBehind(progress.share, place)} />
          <Mark {...progress} simple={isSimple(goal, progress.number)} />
        </>
      ) : (
        <span className="mark plan-item-waiting" aria-hidden="true">
          <Waiting size={20} strokeWidth={1.75} />
        </span>
      )}
      <span className="plan-item-text">
        <span className="plan-item-aim">{goal.aim}</span>
        <span className="plan-item-asks">{asksOf(goal, kind, range, { log, today, weekStart })}</span>
        {goal.details && <span className="plan-item-details">{goal.details}</span>}
      </span>
      {kind === 'day' && <WeekDots weekdays={goal.weekdays} weekStart={weekStart} />}
    </Link>
  )
}

/** "20 pages a day, from 1 January 2027, at 22:00", "on 16 December 2026, moved from 15 December 2026". */
function asksOf(goal, kind, range, { log, today, weekStart }) {
  const past = kind === 'past'
  // A past one-date aim: how it ended already names its date.
  const parts = past && isOneDate(goal) ? [] : [describeGoal(goal, numberFor(goal, range))]
  if (past) parts.push(describeEnd(goal, log, today, weekStart))
  else if (goal.startsOn > today && !isOneDate(goal)) parts.push(`from ${formatDate(goal.startsOn)}`)
  if (goal.times.length && !past) parts.push(describeTimes(goal))
  if (goal.movedFrom) parts.push(`moved from ${formatDate(goal.movedFrom)}`)
  return parts.join(', ')
}
