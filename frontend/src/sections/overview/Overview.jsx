import { CornerUpLeft, Target } from 'lucide-react'
import { Link } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { formatDay } from '../../lib/dates.js'
import { ComingUp } from './ComingUp.jsx'
import { GoalGroup } from './GoalGroup.jsx'
import { MissedAims } from './MissedAims.jsx'
import { SaveReminder } from './SaveReminder.jsx'
import { SyncReminder } from './SyncReminder.jsx'
import { useOverview } from './useOverview.js'
import { YearGrid } from './YearGrid.jsx'
import './overview.css'

/** The first page: the year on top, and under it the goals around the picked day. */
export function Overview() {
  const { data, today } = useStore()
  const { day, year, first, firstYear, thisYear, pickDay, pickYear, rowsFor } = useOverview()

  return (
    <div className="page">
      <YearGrid
        year={year}
        firstYear={firstYear}
        thisYear={thisYear}
        first={first}
        day={day}
        today={today}
        goals={data.goals}
        log={data.log}
        weekStart={data.settings.weekStart}
        onPickDay={pickDay}
        onPickYear={pickYear}
      />

      {data.goals.length === 0 ? (
        <FirstSteps />
      ) : (
        <>
          {day === today && <SyncReminder />}
          {day === today && <SaveReminder />}
          {day === today && <MissedAims />}
          {day !== today && (
            <div className="other-day">
              <button type="button" className="button" onClick={() => pickDay(today)}>
                <CornerUpLeft size={16} aria-hidden="true" />
                Back to today
              </button>
              <p>What you log now counts for {formatDay(day, today)}.</p>
            </div>
          )}
          <div className="board">
            <GoalGroup period="day" day={day} {...rowsFor('day')} />
            <div className="board-side">
              {['week', 'month', 'year'].map((period) => (
                <GoalGroup key={period} period={period} day={day} {...rowsFor(period)} />
              ))}
            </div>
          </div>
          {day === today && <ComingUp />}
        </>
      )}
    </div>
  )
}

function FirstSteps() {
  return (
    <section className="first-steps">
      <h2>Start with one small goal for today</h2>
      <p>
        Log it when it’s done and today’s cell, the one with the orange edge, turns green. The more of a day’s goals you
        finish, the greener its cell.
      </p>
      <div className="button-row">
        <Link className="button button-main" to="/plan" state={{ draft: { period: 'day' } }}>
          <Target size={16} aria-hidden="true" />
          Plan a goal
        </Link>
        <a className="button" href="?demo">
          See an example year
        </a>
      </div>
    </section>
  )
}
