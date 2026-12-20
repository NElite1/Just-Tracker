import { describe, expect, it } from 'vitest'
import { createGoal, createReminder, emptyData } from '../data/model.js'
import { update } from '../data/reducer.js'
import { momentOf } from '../lib/dates.js'
import { aimsInOrder, dueNow, keysBefore, remindersOn, waitFrom } from './due.js'

// A Wednesday. The week runs from Monday 8 to Sunday 14 June.
const today = '2026-06-10'
const at = (time, day = today) => momentOf(day, time)
const starts = (start, end = null, weekdays = null) => ({ start, end, weekdays })
const goal = (id, fields) => ({ ...createGoal({ aim: id, period: 'day', number: 1, startsOn: '2026-06-01', ...fields }), id })
const withGoals = (...goals) => ({ ...emptyData(), settings: { ...emptyData().settings, evening: null }, goals })
const keys = (list) => list.map(({ key }) => key)
/** What rings at a moment, without what is settled. */
const rings = (now, data, rung) => keys(dueNow(now, data, rung).filter(({ settled }) => !settled))

describe('the reminders of a day', () => {
  it('takes each goal on its own days, in order of time', () => {
    const data = withGoals(
      goal('gym', { times: [starts('18:00')], weekdays: [1, 3] }),
      goal('work', { times: [starts('10:00')] }),
      goal('book', { times: [starts('09:00')], repeats: false, startsOn: '2026-06-11' }),
      goal('tea'),
      { ...goal('old', { times: [starts('08:00')] }), stoppedOn: '2026-06-09' },
    )
    expect(keys(remindersOn(today, data))).toEqual(['goal:work:10:00', 'goal:gym:18:00'])
    expect(keys(remindersOn('2026-06-11', data))).toEqual(['goal:book:09:00', 'goal:work:10:00'])
  })

  it('has own reminders on their weekdays, and the week review on the last day of the week', () => {
    const data = {
      ...withGoals(goal('tea')),
      settings: { weekStart: 'monday', morning: '07:30', evening: '21:00', week: '18:00' },
      reminders: [
        createReminder({ id: 'w', text: 'Workout', at: '23:00' }),
        createReminder({ id: 'p', text: 'Plants', at: '09:00', weekdays: [0] }),
      ],
    }
    expect(keys(remindersOn(today, data))).toEqual(['morning::07:30', 'evening::21:00', 'own:w:23:00'])
    const sunday = ['morning::07:30', 'own:p:09:00', 'week::18:00', 'evening::21:00', 'own:w:23:00']
    expect(keys(remindersOn('2026-06-14', data))).toEqual(sunday)
    const fromSunday = { ...data, settings: { ...data.settings, weekStart: 'sunday' } }
    expect(keys(remindersOn('2026-06-13', fromSunday))).toContain('week::18:00')
    expect(keys(remindersOn('2026-06-14', fromSunday))).not.toContain('week::18:00')
  })
})

it('takes the time a goal has on that weekday', () => {
  const data = withGoals(goal('gym', { times: [starts('06:00', '07:00'), starts('09:00', null, [6])] }))
  expect(keys(remindersOn(today, data))).toEqual(['goal:gym:06:00'])
  expect(keys(remindersOn('2026-06-13', data))).toEqual(['goal:gym:09:00'])
  expect(aimsInOrder('2026-06-13', data)[0].time).toMatchObject({ start: '09:00', end: null })
})

describe('what rings now', () => {
  const data = withGoals(goal('work', { times: [starts('10:00')] }))

  it('rings at its time, once, and up to 15 minutes late', () => {
    expect(rings(at('09:59'), data)).toEqual([])
    expect(rings(at('10:00'), data)).toEqual(['goal:work:10:00'])
    expect(rings(at('10:14'), data)).toEqual(['goal:work:10:00'])
    expect(rings(at('10:15'), data)).toEqual([])
    expect(rings(at('10:01'), data, ['goal:work:10:00'])).toEqual([])
  })

  it('stays silent for a goal that is done, but not for one under way', () => {
    const done = { ...data, log: { [today]: { work: 1 } } }
    expect(dueNow(at('10:00'), done)).toMatchObject([{ key: 'goal:work:10:00', settled: true }])
    const water = { ...withGoals(goal('water', { number: 8, times: [starts('15:00')] })), log: { [today]: { water: 5 } } }
    expect(rings(at('15:00'), water)).toEqual(['goal:water:15:00'])
  })

  it('does not ring for a time that was already over when it was set', () => {
    const action = (start) => ({
      type: 'goal/edit',
      id: 'work',
      today,
      fields: {
        aim: 'work',
        unit: '',
        details: '',
        number: 1,
        period: 'day',
        repeats: true,
        startsOn: today,
        times: [starts(start)],
      },
    })
    const set = (start, time) => update(data, { ...action(start), at: at(time).getTime() })
    expect(rings(at('10:06'), set('10:00', '10:05'))).toEqual([])
    expect(rings(at('10:10'), set('10:10', '10:05'))).toEqual(['goal:work:10:10'])
    expect(rings(at('10:00', '2026-06-11'), set('10:00', '10:05'))).toEqual(['goal:work:10:00'])
    const evening = update(data, {
      type: 'settings/set',
      settings: { evening: '21:00' },
      at: at('21:30').getTime(),
    })
    expect(rings(at('21:31'), evening)).toEqual([])
  })

  it('keeps the morning plan until noon and the evening check until midnight', () => {
    const checks = { ...data, settings: { ...data.settings, morning: '08:00', evening: '21:00' } }
    expect(rings(at('11:59'), checks)).toEqual(['morning::08:00'])
    expect(rings(at('12:00'), checks)).toEqual([])
    expect(rings(at('23:59'), checks)).toEqual(['evening::21:00'])
    expect(rings(at('00:00', '2026-06-11'), checks)).toEqual([])
  })

  it('has no evening check when all is done or nothing was planned, but a morning plan for an empty day', () => {
    const checks = { ...data, settings: { ...data.settings, morning: '08:00', evening: '21:00' } }
    expect(rings(at('21:00'), { ...checks, log: { [today]: { work: 1 } } })).toEqual([])
    expect(rings(at('21:00'), { ...checks, goals: [] })).toEqual([])
    expect(rings(at('08:00'), { ...checks, goals: [] })).toEqual(['morning::08:00'])
  })

  it('does not carry a late one over midnight', () => {
    const late = withGoals(goal('sleep', { times: [starts('23:55')] }))
    expect(rings(at('23:59'), late)).toEqual(['goal:sleep:23:55'])
    expect(rings(at('00:05', '2026-06-11'), late)).toEqual([])
  })

  it('knows what was over before a device began to notify', () => {
    const data = withGoals(goal('a', { times: [starts('09:00')] }), goal('b', { times: [starts('11:00')] }))
    expect(keysBefore(at('10:00'), data)).toEqual(['goal:a:09:00'])
  })
})

it('looks again at the next reminder, and at least every minute', () => {
  const data = withGoals(goal('work', { times: [starts('10:00')] }))
  expect(waitFrom(at('08:00'), data)).toBe(60_000)
  expect(waitFrom(new Date(at('10:00') - 20_000), data)).toBe(20_000)
  expect(waitFrom(at('23:00'), data)).toBe(60_000)
})

it('puts goals with a time first and leaves the others in their order', () => {
  const data = withGoals(goal('b'), goal('late', { times: [starts('18:00')] }), goal('a'), goal('early', { times: [starts('07:00')] }))
  expect(aimsInOrder(today, data).map((aim) => aim.goal.id)).toEqual(['early', 'late', 'b', 'a'])
})
