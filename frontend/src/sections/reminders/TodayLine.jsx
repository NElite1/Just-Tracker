import { useEffect, useState } from 'react'
import { useStore } from '../../data/useStore.js'
import { remindersOn } from '../../reminders/due.js'

const NAMES = { morning: 'Morning plan', evening: 'Evening check', week: 'Week review' }
const nameOf = ({ kind, goal, reminder }) => goal?.aim ?? reminder?.text ?? NAMES[kind]
const shareOfDay = (time) => {
  const [hours, minutes] = time.split(':').map(Number)
  return (hours * 60 + minutes) / 1440
}
const clock = (date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

/** Today from midnight to midnight, with a mark for every reminder and one for now. The list below it says it in words. */
export function TodayLine() {
  const { data, today } = useStore()
  const [now, setNow] = useState(() => clock(new Date()))
  useEffect(() => {
    const timer = setInterval(() => setNow(clock(new Date())), 20_000)
    return () => clearInterval(timer)
  }, [])

  const list = remindersOn(today, data)
  if (!list.length) return null
  const next = list.find(({ at }) => at > now)

  return (
    <section className="today-line panel" data-period="day" aria-labelledby="today-line-title">
      <h2 id="today-line-title">Today</h2>
      <div className="day-line" aria-hidden="true">
        <span className="day-line-past" style={{ '--at': shareOfDay(now) }} />
        {[6, 12, 18].map((hour) => (
          <span key={hour} className="day-line-hour" style={{ '--at': hour / 24 }}>
            {hour}:00
          </span>
        ))}
        {list.map(({ key, at }) => (
          <span key={key} className="day-line-mark" data-past={at <= now || undefined} style={{ '--at': shareOfDay(at) }} />
        ))}
      </div>
      <ol>
        {list.map((item) => (
          <li key={item.key} data-past={item.at <= now || undefined} data-next={item === next || undefined}>
            <b>{item.at}</b>
            <span>{nameOf(item)}</span>
            {item === next && <span className="day-line-next">Next</span>}
          </li>
        ))}
      </ol>
    </section>
  )
}
