import { useMemo } from 'react'
import { useStore } from '../../data/useStore.js'
import { reachedGoals } from '../../lib/progress.js'

const newestFirst = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)

/**
 * Months, newest first. Each has its stories, and the goals reached in it with
 * all the times that happened: a weekly goal kept for four weeks is one entry.
 * A time that has a story is told by the story alone.
 */
export function useTimeline() {
  const { data } = useStore()
  const { goals, log, stories, settings } = data

  return useMemo(() => {
    const reached = reachedGoals(goals, log, settings.weekStart)
    const hasStory = ({ goal, range }) =>
      stories.some(({ goal: link }) => link?.id === goal.id && link.start >= range.start && link.start <= range.end)

    const months = new Map()
    const monthOf = (date) => {
      const key = date.slice(0, 7)
      if (!months.has(key)) months.set(key, { key, stories: [], reached: [], count: 0 })
      const month = months.get(key)
      month.count += 1
      return month
    }

    for (const story of [...stories].sort(newestFirst)) monthOf(story.date).stories.push(story)
    for (const time of reached) {
      if (hasStory(time)) continue
      const month = monthOf(time.date)
      const known = month.reached.find((entry) => entry.goal.id === time.goal.id)
      if (known) known.times.push(time)
      else month.reached.push({ goal: time.goal, times: [time] })
    }

    return {
      months: [...months.values()].sort((a, b) => (a.key < b.key ? 1 : -1)),
      reachedCount: reached.length,
    }
  }, [goals, log, stories, settings.weekStart])
}
