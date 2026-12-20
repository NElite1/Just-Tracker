import { useState } from 'react'
import { Link } from 'react-router'
import { APP_TIMES, isOneDate } from '../../data/model.js'
import { useStore } from '../../data/useStore.js'
import { formatDate, rangeOf, weekdayLong, weekdayOf } from '../../lib/dates.js'
import { isPast } from '../../lib/progress.js'
import { describeWeekdays } from '../../lib/text.js'
import { timesOf } from '../../lib/times.js'
import { OwnReminders } from './OwnReminders.jsx'
import { ThisDevice } from './ThisDevice.jsx'
import { TodayLine } from './TodayLine.jsx'
import './reminders.css'

const TIMES = {
  evening: { name: 'Evening check', usual: '21:00', text: () => 'What is still open today. Silent when all is done.' },
  morning: { name: 'Morning plan', usual: '08:00', text: () => 'The goals of the new day.' },
  week: {
    name: 'Week review',
    usual: '18:00',
    text: (lastDay) => `How the week went and what is still open, every ${weekdayLong(lastDay)}.`,
  },
}

/** Everything that can remind: this device, the app's own times, the user's, and the goals with a time. */
export function Reminders() {
  const { data, dispatch, today } = useStore()
  const { settings } = data
  const lastDay = weekdayOf(rangeOf('week', today, settings.weekStart).end)
  const set = (name, at) => dispatch({ type: 'settings/set', settings: { [name]: at } })
  const timed = data.goals
    .filter((goal) => !isPast(goal, today, settings.weekStart))
    .flatMap((goal) => timesOf(goal).map((time) => ({ goal, time })))
    .sort((a, b) => (a.time.start < b.time.start ? -1 : a.time.start > b.time.start ? 1 : 0))

  return (
    <div className="page reminders">
      <h1 className="page-title page-head">Reminders</h1>
      <TodayLine />
      <ThisDevice />

      <section id="app-times" className="panel" aria-labelledby="app-times-title">
        <h2 id="app-times-title">From the app</h2>
        <ul className="reminder-list">
          {APP_TIMES.map((key) => {
            const { name, usual, text } = TIMES[key]
            const at = settings[key]
            return (
              <li key={key}>
                <div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      role="switch"
                      checked={Boolean(at)}
                      onChange={(event) => set(key, event.target.checked ? usual : null)}
                    />
                    {name}
                  </label>
                  <p>{text(lastDay)}</p>
                </div>
                {at && (
                  <TimeField label={`Time of the ${name.toLowerCase()}`} at={at} onChange={(next) => set(key, next)} />
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <OwnReminders />

      <section id="goal-times" className="panel" aria-labelledby="goal-times-title">
        <h2 id="goal-times-title">Goals with a time</h2>
        {timed.length > 0 ? (
          <ul className="reminder-list">
            {timed.map(({ goal, time }) => (
              <li key={`${goal.id}-${time.start}-${time.weekdays}`}>
                <b className="reminder-time">{time.start}</b>
                <div>
                  <Link className="reminder-goal" to={`/plan/${goal.id}`}>
                    {goal.aim}
                  </Link>
                  <p>
                    {isOneDate(goal)
                      ? `On ${formatDate(goal.startsOn)}`
                      : `Every ${time.weekdays ? describeWeekdays(time.weekdays) : 'day'}`}
                    {time.end && `, until ${time.end}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="field-hint">
            Give a daily goal a time in <Link to="/plan">Plan</Link>, such as “Be at work” at 10:00, and it reminds you
            then.
          </p>
        )}
      </section>
    </div>
  )
}

/** Saves each whole time at once. Left half typed, it goes back to the saved one. */
function TimeField({ label, at, onChange }) {
  const [typing, setTyping] = useState(null)
  return (
    <input
      className="input input-time"
      type="time"
      aria-label={label}
      value={typing ?? at}
      required
      onChange={({ target }) => {
        setTyping(target.value)
        if (target.value) onChange(target.value)
      }}
      onBlur={() => setTyping(null)}
    />
  )
}
