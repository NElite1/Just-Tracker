// What each notification says: { title, body, buttons }. Plain words and no
// browser, like due.js.

import { addDays, rangeOf } from '../lib/dates.js'
import { appliesTo, dayScore, isSimple, progressOf, stepFor, toPercent } from '../lib/progress.js'
import { formatNumber, plural } from '../lib/text.js'
import { sayTime } from '../lib/times.js'
import { aimsInOrder } from './due.js'

// About as much as an opened notification shows on Android.
const MAX_LINES = 8
const MAX_DETAILS = 120

const isOpen = (aim) => aim.state !== 'done'
const logButton = ({ goal, number }) => ({
  action: 'log',
  title: isSimple(goal, number) ? 'Done' : `+${formatNumber(stepFor(number))}`,
})

/** "Drink water 5/8", "10:00 Be at work". */
function lineOf({ goal, time, amount, number }) {
  const line = time ? `${time.start} ${goal.aim}` : goal.aim
  return isSimple(goal, number) ? line : `${line} ${formatNumber(amount)}/${formatNumber(number)}`
}

/** The goal after this one that is not done yet, going round to the first. Null when all are done. */
export function nextOpen(aims, goalId) {
  const from = aims.findIndex(({ goal }) => goal.id === goalId)
  for (let step = 1; step <= aims.length; step += 1) {
    const aim = aims[(from + step) % aims.length]
    if (isOpen(aim)) return aim.goal.id
  }
  return null
}

/**
 * The long-living notification with the goals of today. `goalId`: the marked
 * goal, the one its button logs. Once that is done, the mark moves to the next.
 * Null when the day has no goals.
 */
export function todayMessage(day, data, goalId) {
  const aims = aimsInOrder(day, data)
  if (!aims.length) return null
  const open = aims.filter(isOpen)
  if (!open.length) {
    const title = aims.length === 1 ? 'Today’s goal is done' : `All ${aims.length} done today`
    return { title, body: 'See you tomorrow.', buttons: [], goalId: null }
  }

  const isMarked = ({ goal }, id) => goal.id === id
  const marked = open.find((aim) => isMarked(aim, goalId)) ?? open.find((aim) => isMarked(aim, nextOpen(aims, goalId)))
  const rest = open.filter((aim) => aim !== marked).map(lineOf)
  // The marked goal comes first, so it also shows while the notification is folded.
  const lines = [`▸ ${lineOf(marked)}`, ...rest]
  if (lines.length > MAX_LINES) {
    const more = lines.length - MAX_LINES + 1
    lines.splice(MAX_LINES - 1, more, `and ${more} more`)
  }
  const done = aims.length - open.length
  return {
    title: done ? `${done} of ${aims.length} done today` : `${plural(aims.length, 'goal')} for today`,
    body: lines.join('\n'),
    buttons: [logButton(marked), ...(open.length > 1 ? [{ action: 'next', title: 'Next ▸' }] : [])],
    goalId: marked.goal.id,
  }
}

/** The morning plan of a day without goals. */
export const emptyDayMessage = () => ({
  title: 'What will you do today?',
  body: 'Nothing is planned yet. Tap to add a goal.',
  buttons: [],
})

/** One goal at its time. */
export function goalMessage(aim) {
  const { goal, time, amount, number } = aim
  const unit = goal.unit ? ` ${goal.unit}` : ''
  const sentences = time ? [`Planned for ${sayTime(time)}.`] : []
  if (!isSimple(goal, number)) sentences.push(`${formatNumber(amount)} of ${formatNumber(number)}${unit} so far.`)
  const details =
    goal.details.length > MAX_DETAILS ? `${goal.details.slice(0, MAX_DETAILS - 1).trimEnd()}…` : goal.details
  return {
    title: goal.aim,
    body: [sentences.join(' '), details].filter(Boolean).join('\n'),
    buttons: [logButton(aim)],
  }
}

export const ownMessage = ({ text, at }) => ({ title: text, body: `Your reminder for ${at}.`, buttons: [] })

/**
 * How the week went so far: the average of its days, and the goals of the week
 * that are still open. Null when there is nothing to look back on.
 */
export function weekMessage(today, data) {
  const { goals, log, settings } = data
  const range = rangeOf('week', today, settings.weekStart)
  const days = []
  for (let day = range.start; day <= today; day = addDays(day, 1)) {
    const { total, share } = dayScore(day, goals, log)
    if (total) days.push(share)
  }
  const aims = goals
    .filter((goal) => goal.period === 'week' && appliesTo(goal, range, log))
    .map((goal) => ({ goal, ...progressOf(goal, range, log, today) }))
  const open = aims.filter(isOpen)
  if (!days.length && !aims.length) return null

  const average = days.reduce((sum, share) => sum + share, 0) / days.length
  const sentences = []
  if (open.length) sentences.push(`Still open: ${open.map(lineOf).join(', ')}.`)
  else if (aims.length) sentences.push(aims.length === 1 ? 'The goal of the week is done.' : 'All goals of the week are done.')
  else sentences.push('Tap to see your goals.')
  return {
    title: days.length ? `${toPercent(average)}% this week` : 'Your week',
    body: sentences.join(' '),
    buttons: [],
  }
}

/** The answer to a button that was pressed on a reminder from an earlier day. */
export const lateMessage = ({ aim }, date) => ({ title: aim, body: `Logged for ${date}.`, buttons: [] })

export const testMessage = () => ({
  title: 'Reminders work on this device',
  body: 'This is how they look and sound.',
  buttons: [],
})
