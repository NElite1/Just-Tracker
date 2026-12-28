import { CornerUpLeft, Target } from 'lucide-react'
import { Link } from 'react-router'
import { useStore } from '../../data/useStore.js'
import { formatDay } from '../../lib/dates.js'
import { ONE_COLUMN, useMedia } from '../../ui/useMedia.js'
import { ComingUp } from './ComingUp.jsx'
import { GoalGroup } from './GoalGroup.jsx'
import { MissedAims } from './MissedAims.jsx'
import { SaveReminder } from './SaveReminder.jsx'
import { SyncReminder } from './SyncReminder.jsx'
import { useOverview } from './useOverview.js'
import { WeekStrip } from './WeekStrip.jsx'
import { YearGrid } from './YearGrid.jsx'
import './overview.css'

/**
 * The first page: the year, and the goals around the picked day. In one column,
 * as on a phone or tablet, the day comes first and the year after it.
 */
export function Overview() {
  const { data, today } = useStore()
  const { day, year, span, first, firstYear, thisYear, pickDay, pickYear, pickRecent, rowsFor } = useOverview()
  const oneColumn = useMedia(ONE_COLUMN)
  const { goals, log, settings } = data
  const isToday = day === today

  const yearGrid = (
    <YearGrid
      year={year}
      span={span}
      firstYear={firstYear}
      thisYear={thisYear}
      first={first}
      day={day}
      today={today}
      goals={goals}
      log={log}
      weekStart={settings.weekStart}
      onPickDay={pickDay}
      onPickYear={pickYear}
      onPickRecent={pickRecent}
    />
  )
  if (goals.length === 0) {
    return (
      <div className="page overview">
        <h1 className="visually-hidden">Overview</h1>
        {oneColumn ? <FirstSteps /> : yearGrid}
        {oneColumn ? yearGrid : <FirstSteps />}
      </div>
    )
  }

  const dayGoals = (
    <GoalGroup period="day" day={day} {...rowsFor('day')}>
      <WeekStrip
        day={day}
        today={today}
        first={first}
        goals={goals}
        log={log}
        weekStart={settings.weekStart}
        onPickDay={pickDay}
      />
    </GoalGroup>
  )
  const otherGoals = ['week', 'month', 'year'].map((period) => (
    <GoalGroup key={period} period={period} day={day} {...rowsFor(period)} />
  ))
  const notices = isToday && (
    <>
      <SyncReminder />
      <SaveReminder />
    </>
  )
  const otherDay = !isToday && (
    <div className="other-day" data-period="day">
      <p>What you log now counts for {formatDay(day, today)}.</p>
      <button type="button" className="button" onClick={() => pickDay(today)}>
        <CornerUpLeft size={16} aria-hidden="true" />
        Back to today
      </button>
    </div>
  )

  return (
    <div className="page overview">
      <h1 className="visually-hidden">Overview</h1>
      {oneColumn ? (
        <>
          {notices}
          {otherDay}
          {dayGoals}
          {isToday && <MissedAims />}
          {yearGrid}
          <div className="other-goals">{otherGoals}</div>
          {isToday && <ComingUp />}
        </>
      ) : (
        <>
          {yearGrid}
          {notices}
          {otherDay}
          <div className="board">
            <div className="board-column">
              {dayGoals}
              {isToday && <MissedAims />}
              {isToday && <ComingUp />}
            </div>
            <div className="board-column">{otherGoals}</div>
          </div>
        </>
      )}
    </div>
  )
}

function FirstSteps() {
  return (
    <section className="first-steps panel">
      <h2>Start with one small goal for today</h2>
      <p>
        Log it when it’s done and today’s cell, the one with the blue edge, turns green. The more of a day’s goals you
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
