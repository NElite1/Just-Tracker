import { expect, it } from 'vitest'
import { createGoal } from '../../data/model.js'
import { describeEnd, groupGoals } from './planGroups.js'

const today = '2026-12-14'
const goal = (id, period, startsOn, extra = {}) => ({
  ...createGoal({ aim: id, period, number: 1, startsOn, repeats: false }),
  id,
  ...extra,
})

it('groups goals by period and moves finished ones to the end', () => {
  const goals = [
    goal('over', 'day', '2026-12-01'),
    goal('year', 'year', '2026-02-01'),
    goal('ahead', 'day', '2026-12-20'),
    goal('stopped', 'week', '2026-01-01', { repeats: true, stoppedOn: '2026-12-10' }),
    goal('today', 'day', today),
    goal('monday', 'day', '2026-12-01', { repeats: true, weekdays: [1] }),
  ]
  const seen = groupGoals(goals, today, 'monday').map(({ name, goals: list }) => [name, list.map((item) => item.id)])
  expect(seen).toEqual([
    ['On a date', ['today', 'ahead']],
    ['Daily', ['monday']],
    ['Yearly', ['year']],
    ['Past', ['over', 'stopped']],
  ])
})

it('says how a past goal ended', () => {
  const log = { '2026-12-01': { exam: 1 }, '2026-12-09': { trip: 1 } }
  const end = (item) => describeEnd(item, log, today, 'monday')
  expect(end(goal('exam', 'day', '2026-12-01'))).toBe('reached, 1 December 2026')
  expect(end(goal('trip', 'week', '2026-12-07'))).toBe('reached, week of 7 December')
  expect(end(goal('move', 'month', '2026-11-10'))).toBe('missed, November 2026')
  expect(end(goal('gym', 'week', '2026-01-01', { repeats: true, stoppedOn: today }))).toBe(
    'stopped on 14 December 2026',
  )
})
