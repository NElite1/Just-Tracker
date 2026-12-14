import { describe, expect, it } from 'vitest'
import { createGoal, createId, emptyData } from './model.js'
import { reduce } from './reducer.js'

const today = '2026-12-14'
const run = (...actions) => actions.reduce(reduce, emptyData())
const water = {
  ...createGoal({ aim: 'Water', period: 'day', number: 8, unit: 'glasses', startsOn: '2026-12-01' }),
  id: 'water',
}
const gym = { ...createGoal({ aim: 'Gym', period: 'week', number: 3, startsOn: '2026-12-01' }), id: 'gym' }
const fields = {
  aim: 'Water',
  unit: 'glasses',
  details: '',
  number: 8,
  period: 'day',
  repeats: true,
  startsOn: '2026-12-01',
}

describe('logging', () => {
  const add = (by, day = today) => ({ type: 'log/add', goalId: 'water', day, by })

  it('adds up quick taps and never goes below zero', () => {
    expect(run({ type: 'goal/add', goal: water }, add(1), add(1), add(1)).log).toEqual({ [today]: { water: 3 } })
    expect(run({ type: 'goal/add', goal: water }, add(1), add(-5)).log).toEqual({})
  })

  it('sets an exact amount and clears empty days away', () => {
    const set = (amount) => ({ type: 'log/set', goalId: 'water', day: today, amount })
    expect(run(set(2.5)).log).toEqual({ [today]: { water: 2.5 } })
    expect(run(set(2.5), set(0)).log).toEqual({})
  })
})

describe('editing a goal', () => {
  const edit = (changes, id = 'water') => ({ type: 'goal/edit', id, today, fields: { ...fields, ...changes } })

  it('may change everything while nothing is logged', () => {
    const { goals } = run(
      { type: 'goal/add', goal: water },
      edit({ period: 'week', number: 20, startsOn: '2026-12-20' }),
    )
    expect(goals[0]).toMatchObject({
      id: 'water',
      period: 'week',
      startsOn: '2026-12-20',
      numbers: [{ from: '2026-12-20', value: 20 }],
    })
  })

  it('keeps the old number for past periods once something is logged', () => {
    const logged = [
      { type: 'goal/add', goal: water },
      { type: 'log/add', goalId: 'water', day: '2026-12-05', by: 8 },
    ]
    const once = run(...logged, edit({ number: 10, period: 'year' }))
    expect(once.goals[0].period).toBe('day')
    expect(once.goals[0].numbers).toEqual([
      { from: '2026-12-01', value: 8 },
      { from: today, value: 10 },
    ])
    // A second change on the same day replaces the first one.
    const twice = run(...logged, edit({ number: 10 }), edit({ number: 12 }))
    expect(twice.goals[0].numbers).toHaveLength(2)
    expect(twice.goals[0].numbers[1]).toEqual({ from: today, value: 12 })
    // And going back to the old number leaves the entry out of the way.
    expect(run(...logged, edit({ aim: 'More water' })).goals[0].numbers).toHaveLength(1)
  })

  it('counts a new weekly number from the start of the current week', () => {
    const { goals } = run(
      { type: 'goal/add', goal: gym },
      { type: 'log/add', goalId: 'gym', day: '2026-12-05', by: 1 },
      { ...edit({ aim: 'Gym', number: 4 }, 'gym'), today: '2026-12-17' },
    )
    expect(goals[0].numbers).toEqual([
      { from: '2026-12-01', value: 3 },
      { from: '2026-12-14', value: 4 },
    ])
  })
})

describe('stopping and deleting', () => {
  const start = [
    { type: 'goal/add', goal: water },
    { type: 'goal/add', goal: gym },
    { type: 'log/add', goalId: 'water', day: '2026-12-05', by: 8 },
    { type: 'log/add', goalId: 'water', day: '2026-12-06', by: 8 },
    { type: 'log/add', goalId: 'gym', day: '2026-12-06', by: 1 },
  ]

  it('keeps the progress of a stopped goal', () => {
    const data = run(...start, { type: 'goal/stop', id: 'water', today })
    expect(data.goals[0].stoppedOn).toBe(today)
    expect(Object.keys(data.log)).toHaveLength(2)
  })

  it('removes a deleted goal with its progress and nothing else', () => {
    const data = run(...start, { type: 'goal/delete', id: 'water' })
    expect(data.goals.map((goal) => goal.id)).toEqual(['gym'])
    expect(data.log).toEqual({ '2026-12-06': { gym: 1 } })
  })
})

describe('stories', () => {
  const story = (photoIds) => ({ id: 's1', date: today, title: 'Done', text: '', photoIds, goal: null })

  it('keeps photos in step with the story that uses them', () => {
    let data = run({ type: 'story/save', story: story(['p1', 'p2']), photos: { p1: 'one', p2: 'two' } })
    expect(data.photos).toEqual({ p1: 'one', p2: 'two' })
    data = reduce(data, { type: 'story/save', story: story(['p2', 'p3']), photos: { p3: 'three' } })
    expect(data.photos).toEqual({ p2: 'two', p3: 'three' })
    expect(data.stories).toHaveLength(1)
    data = reduce(data, { type: 'story/delete', id: 's1' })
    expect(data.photos).toEqual({})
    expect(data.stories).toEqual([])
  })

  it('does not touch the photos when only words change', () => {
    const before = run({ type: 'story/save', story: story(['p1']), photos: { p1: 'one' } })
    const after = reduce(before, { type: 'story/save', story: { ...story(['p1']), title: 'New' }, photos: {} })
    expect(after.photos).toBe(before.photos)
  })
})

it('makes ids that are different and safe to put in an address', () => {
  const ids = new Set(Array.from({ length: 500 }, createId))
  expect(ids.size).toBe(500)
  for (const id of ids) expect(id).toMatch(/^[a-z0-9]{18}$/)
})

it('complains about an unknown action', () => {
  expect(() => run({ type: 'nope' })).toThrow('nope')
})
