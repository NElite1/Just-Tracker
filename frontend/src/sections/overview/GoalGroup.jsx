import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { datesOfRange, nameOfRange } from '../../lib/dates.js'
import { dayScore } from '../../lib/progress.js'
import { formatNumber } from '../../lib/text.js'
import { useToast } from '../../ui/useToast.js'
import { GoalRow } from './GoalRow.jsx'

/** All goals of one period around the picked day: today's, this week's, and so on. */
export function GoalGroup({ period, day, range, rows, done }) {
  const { data, dispatch, today } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const { goals, log } = data

  const current = range.start <= today && today <= range.end
  const isDay = period === 'day'
  const title = nameOfRange(period, range, today)
  // "This week" needs its dates beside it. "Week of 7 December" does not.
  const dates = current || isDay ? datesOfRange(period, range) : title

  const celebrate = (goal) =>
    toast({
      text: `Goal reached: ${goal.aim}`,
      action: {
        label: 'Write the story',
        onClick: () =>
          navigate('/achievements', {
            state: { draft: { title: goal.aim, date: day, goal: { id: goal.id, aim: goal.aim, start: range.start } } },
          }),
      },
    })

  // Daily goals are reached every day, so only the longer ones get a message.
  const noticeReached = (row, next) => {
    const special = !isDay || !row.goal.repeats
    if (special && row.amount < row.number && next >= row.number) celebrate(row.goal)
  }

  const onStep = (row) => (by) => {
    dispatch({ type: 'log/add', goalId: row.goal.id, day, by })
    noticeReached(row, row.amount + by)
  }

  // The field shows the whole period. What was logged on other days stays, and
  // the picked day takes the difference.
  const onTotal = (row, dayAmount) => (total) => {
    const others = Math.round((row.amount - dayAmount) * 1000) / 1000
    if (total < others) {
      toast({
        text: `Other days already add up to ${formatNumber(others)}. Pick a day in the year above to change it.`,
      })
    }
    dispatch({ type: 'log/set', goalId: row.goal.id, day, amount: Math.max(0, total - others) })
    noticeReached(row, total)
  }

  const score = isDay && rows.length ? dayScore(day, goals, log) : null

  return (
    <section
      className="goal-group"
      data-period={period}
      id={`goals-${period}`}
      aria-labelledby={`goals-${period}-title`}
    >
      <header className="goal-group-head">
        <div>
          <h2 id={`goals-${period}-title`}>{title}</h2>
          {!title.includes(dates) && <p className="goal-group-dates">{dates}</p>}
        </div>
        {rows.length > 0 && (
          <p className="goal-group-count">
            {done} of {rows.length}
            {score && <strong>{score.percent}%</strong>}
          </p>
        )}
        {current && (
          <Link
            className="button button-quiet"
            to="/plan"
            state={{ draft: { period } }}
            aria-label={`Plan a goal for the ${period}`}
          >
            <Plus size={16} aria-hidden="true" />
            Plan
          </Link>
        )}
      </header>

      {rows.length ? (
        <ul>
          {rows.map((row) => {
            const dayAmount = log[day]?.[row.goal.id] ?? 0
            return (
              <GoalRow
                key={row.goal.id}
                {...row}
                dayAmount={dayAmount}
                large={isDay}
                onStep={onStep(row)}
                onTotal={onTotal(row, dayAmount)}
              />
            )
          })}
        </ul>
      ) : (
        <p className="goal-group-empty">
          {current ? `No goals for ${isDay ? 'today' : `this ${period}`} yet.` : 'Nothing was planned then.'}
        </p>
      )}
    </section>
  )
}
