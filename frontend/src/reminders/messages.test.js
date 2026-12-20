import { describe, expect, it } from 'vitest'
import { createGoal, emptyData } from '../data/model.js'
import { aimOn, aimsInOrder } from './due.js'
import { goalMessage, nextOpen, todayMessage, weekMessage } from './messages.js'

const today = '2026-06-10'
const starts = (start, end = null) => ({ start, end, weekdays: null })
const goal = (id, aim, fields) => ({
  ...createGoal({ aim, period: 'day', number: 1, startsOn: '2026-06-01', ...fields }),
  id,
})
const water = goal('water', 'Drink water', { number: 8, unit: 'glasses' })
const work = goal('work', 'Be at work', { times: [starts('10:00')] })
const gym = goal('gym', 'Workout', { times: [starts('23:00')] })
const walk = goal('walk', 'Walk', { number: 8000, unit: 'steps' })
const withLog = (log, ...goals) => ({ ...emptyData(), goals, log: { [today]: log } })
const read = ({ title, body, buttons }) => [title, body.split('\n'), buttons.map((button) => button.title)]

describe('the Today notification', () => {
  it('shows the marked goal first, the rest by time, and the buttons for the marked one', () => {
    const data = withLog({ water: 5 }, water, gym, work)
    expect(read(todayMessage(today, data, 'water'))).toEqual([
      '3 goals for today',
      ['▸ Drink water 5/8', '10:00 Be at work', '23:00 Workout'],
      ['+1', 'Next ▸'],
    ])
    expect(read(todayMessage(today, data))).toEqual([
      '3 goals for today',
      ['▸ 10:00 Be at work', '23:00 Workout', 'Drink water 5/8'],
      ['Done', 'Next ▸'],
    ])
  })

  it('leaves out what is done and moves the mark on', () => {
    const message = todayMessage(today, withLog({ work: 1 }, water, gym, work), 'work')
    expect(read(message)).toEqual(['1 of 3 done today', ['▸ 23:00 Workout', 'Drink water 0/8'], ['Done', 'Next ▸']])
    expect(message.goalId).toBe('gym')
  })

  it('has no Next for the last goal, and no buttons when all is done', () => {
    expect(read(todayMessage(today, withLog({ work: 1, gym: 1 }, gym, work, walk)))).toEqual([
      '2 of 3 done today',
      ['▸ Walk 0/8,000'],
      ['+100'],
    ])
    expect(read(todayMessage(today, withLog({ work: 1, gym: 1 }, gym, work)))).toEqual([
      'All 2 done today',
      ['See you tomorrow.'],
      [],
    ])
    expect(todayMessage(today, withLog({ work: 1 }, work)).title).toBe('Today’s goal is done')
    expect(todayMessage(today, withLog({}))).toBe(null)
  })

  it('cuts a long list', () => {
    const many = Array.from({ length: 12 }, (_, index) => goal(`g${index}`, `Goal ${index}`))
    const lines = todayMessage(today, withLog({}, ...many)).body.split('\n')
    expect(lines).toHaveLength(8)
    expect(lines.at(-1)).toBe('and 5 more')
  })

  it('goes round the goals that are left', () => {
    const aims = aimsInOrder(today, withLog({ gym: 1 }, water, gym, work, walk))
    expect(nextOpen(aims, 'work')).toBe('water')
    expect(nextOpen(aims, 'water')).toBe('walk')
    expect(nextOpen(aims, 'walk')).toBe('work')
    expect(nextOpen(aims, 'gone')).toBe('work')
  })
})

it('says what a goal asks for', () => {
  const say = (data, id) => read(goalMessage(aimOn(today, id, data)))
  expect(say(withLog({}, work), 'work')).toEqual(['Be at work', ['Planned for 10:00.'], ['Done']])
  const run = { ...work, times: [starts('06:00', '07:00')] }
  expect(say(withLog({}, run), 'work')).toEqual(['Be at work', ['Planned for 06:00 to 07:00.'], ['Done']])
  // Its time was taken off while the notification was still there.
  expect(say(withLog({}, { ...work, times: [] }), 'work')).toEqual(['Be at work', [''], ['Done']])
  const tea = { ...water, times: [starts('15:00')], details: 'Warm, not cold' }
  expect(say(withLog({ water: 5 }, tea), 'water')).toEqual([
    'Drink water',
    ['Planned for 15:00. 5 of 8 glasses so far.', 'Warm, not cold'],
    ['+1'],
  ])
})

describe('the week review', () => {
  const weekly = (id, aim, number) => goal(id, aim, { period: 'week', number })

  it('gives the average of the days so far and the goals still open', () => {
    const data = {
      ...emptyData(),
      goals: [work, weekly('swim', 'Swim', 3), weekly('call', 'Call my parents', 1)],
      log: { '2026-06-08': { work: 1, swim: 1 }, '2026-06-09': { swim: 1 }, [today]: { work: 1 } },
    }
    expect(read(weekMessage(today, data))).toEqual(['67% this week', ['Still open: Swim 2/3, Call my parents.'], []])
  })

  it('speaks of what there is', () => {
    const only = (...goals) => ({ ...emptyData(), goals, log: { [today]: { swim: 3 } } })
    expect(read(weekMessage(today, only(weekly('swim', 'Swim', 3))))[0]).toBe('Your week')
    expect(read(weekMessage(today, only(weekly('swim', 'Swim', 3))))[1]).toEqual(['The goal of the week is done.'])
    expect(read(weekMessage(today, only(work)))).toEqual(['0% this week', ['Tap to see your goals.'], []])
    expect(weekMessage(today, only())).toBe(null)
  })
})
