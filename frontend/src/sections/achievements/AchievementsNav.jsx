import { formatMonth } from '../../lib/dates.js'
import { scrollToId } from '../../ui/scrollToId.js'
import { useTimeline } from './useTimeline.js'

export function AchievementsNav() {
  const { months } = useTimeline()
  const years = [...new Set(months.map((month) => month.key.slice(0, 4)))]

  if (!months.length) {
    return (
      <>
        <h2 className="sidebar-title">Months</h2>
        <p className="sidebar-note">They appear with your first story or reached goal.</p>
      </>
    )
  }
  return years.map((year) => (
    <div key={year} className="sidebar-block">
      <h2 className="sidebar-title">{year}</h2>
      <ul className="sidebar-list">
        {months
          .filter((month) => month.key.startsWith(year))
          .map((month) => (
            <li key={month.key}>
              <button type="button" className="sidebar-item" onClick={() => scrollToId(`month-${month.key}`)}>
                <span className="sidebar-item-name">{formatMonth(`${month.key}-01`).split(' ')[0]}</span>
                <span className="sidebar-count">{month.count}</span>
              </button>
            </li>
          ))}
      </ul>
    </div>
  ))
}
