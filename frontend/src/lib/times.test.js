import { describe, expect, it } from 'vitest'
import { cleanTimes, createGoal } from '../data/model.js'
import { describeTimes, inOrderOfTime, lengthOf, marksNow, timeOn, timesOf, usualTime } from './times.js'

const wednesday = '2026-06-10'
const saturday = '2026-06-13'
const at = (start, end = null, weekdays = null) => ({ start, end, weekdays })
const goal = (id, times = [], fields) => ({
  ...createGoal({ aim: id, period: 'day', number: 1, startsOn: '2026-06-01', times, ...fields }),
  id,
})
const ids = (goals) => goals.map(({ id }) => id)

describe('the times a goal keeps', () => {
  const day = { period: 'day', repeats: true, weekdays: null }

  it('has the usual one first, and one time for each weekday', () => {
    const times = [at('09:00', null, [6, 0]), at('06:00', '07:00'), at('12:00'), at('10:00', null, [6, 3])]
    expect(cleanTimes(times, day)).toEqual([at('06:00', '07:00'), at('09:00', null, [0, 6]), at('10:00', null, [3])])
  })

  it('drops days the goal does not have, and all of them when it has no day', () => {
    const times = [at('06:00'), at('09:00', null, [6])]
    expect(cleanTimes(times, { ...day, weekdays: [1, 3] })).toEqual([at('06:00')])
    expect(cleanTimes(times, { ...day, repeats: false })).toEqual([at('06:00')])
    expect(cleanTimes(times, { ...day, period: 'week' })).toEqual([])
    expect(cleanTimes(undefined, day)).toEqual([])
  })

  it('has no usual one when each day has its own', () => {
    const weekend = { ...day, weekdays: [0, 6] }
    expect(cleanTimes([at('08:00'), at('09:00', null, [0, 6])], weekend)).toEqual([at('09:00')])
    const both = [at('09:00', null, [6]), at('10:00', null, [0])]
    expect(cleanTimes([at('08:00'), ...both], weekend)).toEqual(both)
  })

  it('has no finish that is the same as the start', () => {
    expect(cleanTimes([at('06:00', '06:00')], day)).toEqual([at('06:00')])
  })
})

describe('the time of a day', () => {
  const workout = goal('workout', [at('06:00', '07:00'), at('09:00', null, [6])])

  it('is the usual one, or the one of that weekday', () => {
    expect(timeOn(workout, wednesday)).toEqual(at('06:00', '07:00'))
    expect(timeOn(workout, saturday)).toEqual(at('09:00', null, [6]))
    expect(timeOn(goal('read'), wednesday)).toBe(null)
    expect(timeOn(goal('late', [at('09:00', null, [6])]), wednesday)).toBe(null)
  })

  it('orders goals, the ones without a time last and as they were', () => {
    const goals = [goal('b'), goal('late', [at('18:00')]), workout, goal('a'), goal('early', [at('06:00', '06:30')])]
    expect(ids(inOrderOfTime(goals))).toEqual(['early', 'workout', 'late', 'b', 'a'])
    expect(ids(inOrderOfTime(goals, (item) => timeOn(item, saturday)))).toEqual(['early', 'workout', 'late', 'b', 'a'])
    expect(ids(goals)).toEqual(['b', 'late', 'workout', 'a', 'early'])
  })

  it('knows which days are left for the usual one', () => {
    expect(timesOf(workout).map(({ weekdays }) => weekdays)).toEqual([[0, 1, 2, 3, 4, 5], [6]])
    expect(timesOf(goal('a', [at('08:00')], { weekdays: [0, 6] }))).toEqual([at('08:00', null, [0, 6])])
    expect(timesOf(goal('a', [at('08:00')]))).toEqual([at('08:00')])
    expect(timesOf(goal('read'))).toEqual([])
    expect(usualTime(goal('read'))).toBe(null)
  })

  it('is said in words', () => {
    expect(describeTimes(goal('a', [at('10:00')]))).toBe('at 10:00')
    expect(describeTimes(workout)).toBe('06:00 to 07:00, every Saturday at 09:00')
    expect(describeTimes(goal('read'))).toBe('')
  })
})

describe('lengthOf', () => {
  it.each([
    ['06:00', '07:00', '1 hour'],
    ['06:00', '06:45', '45 minutes'],
    ['23:00', '00:00', '1 hour'],
    ['23:00', '12:00', '13 hours'],
    ['22:30', '07:31', '9 hours 1 minute'],
  ])('%s to %s is %s', (start, end, length) => expect(lengthOf({ start, end })).toBe(length))
})

describe('against the clock', () => {
  const row = (id, time, state = 'idle') => ({ goal: { id }, time, state })
  const rows = [
    row('workout', at('06:00', '07:00')),
    row('work', at('10:00')),
    row('lunch', at('13:00', '14:00'), 'done'),
    row('call', at('18:00', '18:30')),
    row('cook', at('18:00', '19:00')),
    row('sleep', at('23:00', '07:00')),
    row('read', null),
  ]
  const marks = (clock) => Object.fromEntries(marksNow(rows, clock))

  it('marks what is next, what is on now and what has passed, and nothing that is done', () => {
    expect(marks('05:00')).toEqual({ workout: 'next' })
    expect(marks('06:00')).toEqual({ workout: 'now', work: 'next' })
    expect(marks('07:00')).toEqual({ workout: 'passed', work: 'next' })
    expect(marks('10:00')).toMatchObject({ work: 'now' })
    expect(marks('10:01')).toEqual({ workout: 'passed', work: 'passed', call: 'next', cook: 'next' })
  })

  it('keeps what runs past midnight until the day is over', () => {
    expect(marks('23:59')).toMatchObject({ sleep: 'now', cook: 'passed' })
    expect(marks('06:30')).toEqual({ workout: 'now', work: 'next' })
  })
})
