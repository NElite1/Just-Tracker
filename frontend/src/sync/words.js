import { plural } from '../lib/text.js'

/** What a sync changed here, as a list: ["12 logs", "1 new goal", "2 new stories"]. */
export function describeResult({ logs, goals, stories, reminders, profile }) {
  const kinds = [
    ['added', 'new'],
    ['edited', 'changed'],
    ['deleted', 'deleted'],
  ]
  const parts = logs ? [plural(logs, 'log')] : []
  for (const [key, word] of kinds) {
    if (goals[key]) parts.push(plural(goals[key], `${word} goal`))
  }
  for (const [key, word] of kinds) {
    if (stories[key]) parts.push(plural(stories[key], `${word} story`, `${word} stories`))
  }
  for (const [key, word] of kinds) {
    if (reminders[key]) parts.push(plural(reminders[key], `${word} reminder`))
  }
  if (profile) parts.push('Your profile')
  return parts
}
