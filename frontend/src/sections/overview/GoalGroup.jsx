import { Plus } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router'
import { useClock } from '../../data/useClock.js'
import { useStore } from '../../data/useStore.js'
import { datesOfRange, nameOfRange, placeIn } from '../../lib/dates.js'
import { dayScore, isBehind } from '../../lib/progress.js'
import { formatNumber } from '../../lib/text.js'
import { marksNow } from '../../lib/times.js'
import { NowLabel } from '../../ui/Lane.jsx'
import { useToast } from '../../ui/useToast.js'
import { GoalRow } from './GoalRow.jsx'

/**
 * All goals of one period around the picked day: today's, this week's, and so
 * on. `children` go between the title and the goals.
 */
export function GoalGroup({ period, day, range, rows, done, children }) {
  const { data, dispatch, today } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const { goals, log } = data

  const current = range.start <= today && today <= range.end
  const isDay = period === 'day'
  const title = nameOfRange(period, range, today)
  // "This week" needs its dates beside it. "Week of 7 December" does not.
  const dates = current || isDay ? datesOfRange(period, range) : title
  const place = placeIn(range, today)
  const clock = useClock()
  const marks = isDay && current ? marksNow(rows, clock) : null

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
  const lanes = useFullDay(day, score?.level === 10)

  return (
    <section
      className="goal-group panel"
      data-period={period}
      id={`goals-${period}`}
      aria-labelledby={`goals-${period}-title`}
    >
      <header className="goal-group-head">
        {!isDay && <span className="period-mark" aria-hidden="true" />}
        <div className="goal-group-name">
          <h2 id={`goals-${period}-title`}>{title}</h2>
          {!title.includes(dates) && (
            <p className="goal-group-dates">
              {dates}
              {place && `, day ${place.day} of ${place.days}`}
            </p>
          )}
        </div>
        {rows.length > 0 && (
          <p className="goal-group-count" data-full={score?.level === 10 || undefined}>
            {score && <strong>{score.percent}%</strong>}
            <span>
              {done} of {rows.length}
            </span>
          </p>
        )}
        {current && (
          <Link
            className={isDay ? 'button' : 'icon-button'}
            to="/plan"
            state={{ draft: { period } }}
            aria-label={`Plan a goal for the ${period}`}
            title={isDay ? undefined : `Plan a goal for the ${period}`}
          >
            <Plus size={isDay ? 16 : 18} aria-hidden="true" />
            {isDay && 'Plan'}
          </Link>
        )}
      </header>

      {children}

      {rows.length ? (
        <div className="lanes">
          {place && <NowLabel now={place.share} />}
          <ul ref={lanes}>
            {rows.map((row) => {
              const dayAmount = log[day]?.[row.goal.id] ?? 0
              return (
                <GoalRow
                  key={row.goal.id}
                  {...row}
                  now={place?.share}
                  behind={isBehind(row.share, place)}
                  mark={marks?.get(row.goal.id)}
                  dayAmount={dayAmount}
                  onStep={onStep(row)}
                  onTotal={onTotal(row, dayAmount)}
                />
              )
            })}
          </ul>
        </div>
      ) : (
        <p className="goal-group-empty">
          {current ? `No goals for ${isDay ? 'today' : `this ${period}`} yet.` : 'Nothing was planned then.'}
        </p>
      )}
    </section>
  )
}

/** The moment the last goal of a day is done, a light runs down its lanes once. */
function useFullDay(day, full) {
  const list = useRef(null)
  const before = useRef({ day, full })
  useEffect(() => {
    const last = before.current
    before.current = { day, full }
    if (!full || last.full || last.day !== day) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    list.current?.querySelectorAll('.lane-fill').forEach((fill, index) => {
      fill.animate?.([{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)' }, { filter: 'brightness(1)' }], {
        duration: 620,
        delay: 260 + index * 55,
        easing: 'ease-out',
      })
    })
  }, [day, full])
  return list
}
