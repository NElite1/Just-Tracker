import { describe, expect, it } from 'vitest'
import { placeIn, rangeOf } from './dates.js'
import {
  amountIn,
  appliesTo,
  canMove,
  countDays,
  dayAimsOn,
  dayScore,
  firstDay,
  hasProgress,
  isBehind,
  isPast,
  isSimple,
  missedAims,
  numberFor,
  progressOf,
  reachedGoals,
  stepFor,
  toPercent,
} from './progress.js'

const today = '2026-12-14' // a Monday
const goal = (id, period, value, extra = {}) => ({
  id,
  aim: id,
  period,
  numbers: [{ from: extra.startsOn ?? '2026-12-01', value }],
  unit: '',
  details: '',
  repeats: true,
  times: [],
  startsOn: '2026-12-01',
  stoppedOn: null,
  ...extra,
})

describe('isBehind', () => {
  const week = (day) => placeIn(rangeOf('week', day), day)

  it('counts only the days before today, so nobody is late on the first day', () => {
    expect(isBehind(0, week('2026-12-14'))).toBe(false)
    expect(isBehind(0, week('2026-12-15'))).toBe(true)
  })

  it('compares with the time that has passed', () => {
    // Friday: four of seven days are over.
    expect(isBehind(1 / 2, week('2026-12-18'))).toBe(true)
    expect(isBehind(4 / 7, week('2026-12-18'))).toBe(false)
    expect(isBehind(1, week('2026-12-20'))).toBe(false)
  })

  it('says nothing about a single day or a period that is over', () => {
    expect(isBehind(0, null)).toBe(false)
  })
})

describe('progressOf', () => {
  const water = goal('water', 'day', 8)
  const day = (key) => rangeOf('day', key)

  it('goes from nothing to reached', () => {
    const at = (amount) => progressOf(water, day(today), { [today]: { water: amount } }, today)
    expect(progressOf(water, day(today), {}, today)).toMatchObject({ amount: 0, share: 0, state: 'idle' })
    expect(at(5)).toMatchObject({ amount: 5, number: 8, share: 0.625, state: 'progress' })
    expect(at(8)).toMatchObject({ share: 1, state: 'done' })
  })

  it('caps the circle at 100% but keeps the real amount', () => {
    expect(progressOf(water, day(today), { [today]: { water: 11 } }, today)).toMatchObject({
      amount: 11,
      share: 1,
      state: 'done',
    })
  })

  it('calls an ended, unfinished period missed', () => {
    const log = { '2026-12-13': { water: 5 } }
    expect(progressOf(water, day('2026-12-13'), log, today).state).toBe('missed')
    expect(progressOf(water, day('2026-12-12'), log, today).state).toBe('missed')
  })

  it('adds a week, month and year up from its days', () => {
    const log = {
      '2026-11-30': { gym: 1 },
      '2026-12-07': { gym: 1 },
      '2026-12-13': { gym: 1 },
      '2026-12-14': { gym: 1 },
      '2027-01-01': { gym: 1 },
    }
    expect(amountIn('gym', rangeOf('week', '2026-12-10'), log)).toBe(2)
    expect(amountIn('gym', rangeOf('week', '2026-12-13', 'sunday'), log)).toBe(2)
    expect(amountIn('gym', rangeOf('month', today), log)).toBe(3)
    expect(amountIn('gym', rangeOf('year', today), log)).toBe(4)
  })

  it('reaches a decimal number despite rounding', () => {
    const run = goal('run', 'week', 0.3)
    const log = { '2026-12-14': { run: 0.1 }, '2026-12-15': { run: 0.2 } }
    expect(progressOf(run, rangeOf('week', today), log, today).state).toBe('done')
  })
})

describe('toPercent', () => {
  it('shows 100 only when reached and 0 only when nothing is done', () => {
    expect(toPercent(0)).toBe(0)
    expect(toPercent(0.001)).toBe(1)
    expect(toPercent(0.625)).toBe(63)
    expect(toPercent(0.999)).toBe(99)
    expect(toPercent(1)).toBe(100)
  })
})

describe('a changed number', () => {
  it('leaves earlier periods with the number they had', () => {
    const water = goal('water', 'day', 8, {
      numbers: [
        { from: '2026-12-01', value: 8 },
        { from: '2026-12-10', value: 10 },
      ],
    })
    expect(numberFor(water, rangeOf('day', '2026-12-09'))).toBe(8)
    expect(numberFor(water, rangeOf('day', '2026-12-10'))).toBe(10)
    expect(numberFor(water, rangeOf('day', '2026-11-01'))).toBe(8)
  })
})

describe('appliesTo', () => {
  const on = (item, period, day, log = {}) => appliesTo(item, rangeOf(period, day), log)

  it('starts with the period that holds the first day', () => {
    const gym = goal('gym', 'week', 3, { startsOn: '2026-12-09' })
    expect(on(gym, 'week', '2026-12-06')).toBe(false)
    expect(on(gym, 'week', '2026-12-07')).toBe(true)
    expect(on(gym, 'week', '2027-03-01')).toBe(true)
  })

  it('keeps finished periods and drops the current one when stopped', () => {
    const daily = goal('water', 'day', 8, { stoppedOn: today })
    expect(on(daily, 'day', '2026-12-13')).toBe(true)
    expect(on(daily, 'day', today)).toBe(false)

    const weekly = goal('gym', 'week', 3, { stoppedOn: '2026-12-16' })
    expect(on(weekly, 'week', '2026-12-13')).toBe(true)
    expect(on(weekly, 'week', '2026-12-14')).toBe(false)
  })

  it('keeps the period it was stopped in when the goal was already reached there', () => {
    const weekly = goal('gym', 'week', 3, { stoppedOn: '2026-12-16' })
    expect(on(weekly, 'week', today, { '2026-12-14': { gym: 2 } })).toBe(false)
    expect(on(weekly, 'week', today, { '2026-12-14': { gym: 2 }, '2026-12-15': { gym: 1 } })).toBe(true)
    expect(on(weekly, 'week', '2026-12-21', { '2026-12-22': { gym: 3 } })).toBe(false)
  })

  it('counts a one-time goal in its own period only', () => {
    const once = goal('trip', 'month', 1, { repeats: false, startsOn: '2026-12-20' })
    expect(on(once, 'month', '2026-11-30')).toBe(false)
    expect(on(once, 'month', '2026-12-01')).toBe(true)
    expect(on(once, 'month', '2027-01-01')).toBe(false)
  })

  it('knows when a goal is over', () => {
    const once = goal('trip', 'week', 1, { repeats: false, startsOn: '2026-12-10' })
    expect(isPast(once, '2026-12-13')).toBe(false)
    expect(isPast(once, '2026-12-14')).toBe(true)
    expect(isPast(goal('water', 'day', 8), today)).toBe(false)
    expect(isPast(goal('water', 'day', 8, { stoppedOn: today }), today)).toBe(true)
  })
})

describe('dayScore', () => {
  const goals = [goal('a', 'day', 1), goal('b', 'day', 8), goal('c', 'day', 10), goal('gym', 'week', 3)]
  const score = (entries, list = goals) => dayScore(today, list, entries ? { [today]: entries } : {})

  it('leaves an untouched day empty', () => {
    expect(score(null)).toMatchObject({ percent: 0, done: 0, total: 3, level: 0 })
  })

  it('averages the daily goals, partly done ones included', () => {
    expect(score({ a: 1, b: 4 })).toMatchObject({ share: 0.5, percent: 50, done: 1, total: 3, level: 5 })
  })

  it('is fully green only when every daily goal is reached', () => {
    expect(score({ a: 1, b: 8, c: 9 })).toMatchObject({ percent: 97, done: 2, level: 9 })
    expect(score({ a: 1, b: 8, c: 10 })).toMatchObject({ percent: 100, done: 3, level: 10 })
  })

  it('does not let one goal done twice cover for another', () => {
    expect(score({ a: 5, b: 80 })).toMatchObject({ percent: 67, done: 2, level: 6 })
  })

  it('gives the lightest green for work on a longer goal alone', () => {
    expect(score({ gym: 1 })).toMatchObject({ percent: 0, others: ['gym'], level: 1 })
    expect(score({ gym: 1 }, [goal('gym', 'week', 3)])).toMatchObject({ total: 0, level: 1 })
  })

  it('never lowers a day for work on a longer goal', () => {
    expect(score({ a: 1, b: 4, gym: 1 }).level).toBe(score({ a: 1, b: 4 }).level)
  })

  it('shows any start at all', () => {
    expect(score({ c: 1 })).toMatchObject({ percent: 3, level: 1 })
  })

  it('never empties a day that had something done because the goal was stopped later that day', () => {
    const stopped = goal('b', 'day', 8, { stoppedOn: today })
    expect(score({ b: 8 }, [stopped])).toMatchObject({ percent: 100, done: 1, total: 1, level: 10 })
    expect(score({ b: 5 }, [stopped])).toMatchObject({ total: 0, others: ['b'], level: 1 })
  })

  it('finds no goals and no progress on an empty day', () => {
    expect(dayScore(today, [], {})).toMatchObject({ percent: 0, total: 0, level: 0 })
  })
})

describe('reachedGoals', () => {
  it('lists each finished period once, newest first, on the day it was reached', () => {
    const gym = goal('gym', 'week', 2)
    const log = {
      '2026-12-01': { gym: 1 },
      '2026-12-03': { gym: 1 },
      '2026-12-05': { gym: 1 },
      '2026-12-08': { gym: 1 },
      '2026-12-14': { gym: 2 },
    }
    const reached = reachedGoals([gym], log)
    expect(reached.map(({ date, amount }) => [date, amount])).toEqual([
      ['2026-12-14', 2],
      ['2026-12-03', 3],
    ])
  })

  it('leaves repeating daily goals out and keeps one-time ones', () => {
    const log = { [today]: { water: 8, test: 1 } }
    const goals = [goal('water', 'day', 8), goal('test', 'day', 1, { repeats: false, startsOn: today })]
    expect(reachedGoals(goals, log).map((item) => item.goal.id)).toEqual(['test'])
  })

  it('keeps a goal that was reached and then stopped in the same period', () => {
    const books = goal('books', 'year', 12, { startsOn: '2026-01-01', stoppedOn: '2026-12-10' })
    expect(reachedGoals([books], { '2026-11-02': { books: 12 } }).map((item) => item.date)).toEqual(['2026-11-02'])
    expect(reachedGoals([books], { '2026-11-02': { books: 11 } })).toEqual([])
  })

  it('uses the number that was asked for at the time', () => {
    const books = goal('books', 'month', 1, {
      startsOn: '2026-10-01',
      numbers: [
        { from: '2026-10-01', value: 1 },
        { from: '2026-12-01', value: 3 },
      ],
    })
    const log = { '2026-10-09': { books: 1 }, '2026-12-09': { books: 1 } }
    expect(reachedGoals([books], log).map((item) => item.date)).toEqual(['2026-10-09'])
  })
})

describe('small helpers', () => {
  const goals = [goal('a', 'day', 1), goal('b', 'day', 1)]
  const log = { '2026-12-02': { a: 1, b: 1 }, '2026-12-03': { a: 1 } }

  it('adds one at a time, and round amounts for goals in the thousands', () => {
    expect([1, 8, 20, 300, 1000].map(stepFor)).toEqual([1, 1, 1, 1, 1])
    expect([1500, 8000, 10_000, 25_000].map(stepFor)).toEqual([100, 100, 1000, 1000])
  })

  it('treats a plain "once" as done or not done', () => {
    expect(isSimple(goal('a', 'week', 1), 1)).toBe(true)
    expect(isSimple(goal('a', 'week', 2), 2)).toBe(false)
    expect(isSimple(goal('a', 'week', 1, { unit: 'book' }), 1)).toBe(false)
  })

  it('finds the first day, counts days, and knows about progress', () => {
    expect(firstDay([], {})).toBe(null)
    expect(firstDay(goals, { '2026-11-20': { a: 1 } })).toBe('2026-11-20')
    expect(countDays(goals, log)).toEqual({ active: 2, full: 1 })
    expect(hasProgress('b', log)).toBe(true)
    expect(hasProgress('c', log)).toBe(false)
  })
})

describe('weekday aims', () => {
  // 14 December 2026 is a Monday.
  const monday = goal('code', 'day', 1, { weekdays: [1] })
  const tuesday = goal('business', 'day', 1, { weekdays: [2] })
  const everyDay = goal('water', 'day', 8)
  const book = goal('book', 'day', 1, { repeats: false, startsOn: '2026-12-16' })
  const goals = [monday, tuesday, everyDay, book]

  it('count only on their weekdays', () => {
    expect(appliesTo(monday, rangeOf('day', today), {})).toBe(true)
    expect(appliesTo(monday, rangeOf('day', '2026-12-15'), {})).toBe(false)
    expect(appliesTo(monday, rangeOf('day', '2026-12-21'), {})).toBe(true)
  })

  it('are the aims of their days, with every-day aims and that date’s', () => {
    const ids = (day) => dayAimsOn(day, goals, {}).map((item) => item.id)
    expect(ids(today)).toEqual(['code', 'water'])
    expect(ids('2026-12-15')).toEqual(['business', 'water'])
    expect(ids('2026-12-16')).toEqual(['water', 'book'])
    expect(dayAimsOn('2026-12-16', [monday, tuesday], {})).toEqual([])
  })

  it('score a day only where they count', () => {
    expect(dayScore('2026-12-15', [monday, tuesday], { '2026-12-15': { business: 1 } })).toMatchObject({
      total: 1,
      level: 10,
    })
    expect(dayScore('2026-12-16', [monday, tuesday], {})).toMatchObject({ total: 0, level: 0 })
  })
})

describe('moving a one-date aim', () => {
  const aim = (id, startsOn, extra) => goal(id, 'day', 1, { repeats: false, startsOn, ...extra })

  it('is possible once, for a one-date aim still on', () => {
    expect(canMove(aim('book', today))).toBe(true)
    expect(canMove(aim('book', today, { movedFrom: '2026-12-10' }))).toBe(false)
    expect(canMove(aim('book', today, { stoppedOn: today }))).toBe(false)
    expect(canMove(goal('water', 'day', 8))).toBe(false)
    expect(canMove(goal('trip', 'month', 1, { repeats: false }))).toBe(false)
  })

  it('is offered for aims missed in the last week, oldest first', () => {
    const goals = [
      aim('done', '2026-12-12'),
      aim('late', '2026-12-13'),
      aim('early', '2026-12-08'),
      aim('old', '2026-12-01'),
      aim('moved', '2026-12-12', { movedFrom: '2026-12-11' }),
      aim('today', today),
    ]
    const log = { '2026-12-12': { done: 1 } }
    expect(missedAims(goals, log, today).map((item) => item.id)).toEqual(['early', 'late'])
  })
})
