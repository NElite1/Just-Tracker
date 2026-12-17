import { describe, expect, it } from 'vitest'
import { readBackup, toBackup } from './backup.js'
import { createDemoData } from './demo.js'
import { describeMerge, mergeData } from './merge.js'
import { createGoal, createReminder, emptyChanged, emptyData } from './model.js'
import { update } from './reducer.js'

const today = '2026-12-14'
const goal = (id, fields) => ({ ...createGoal({ aim: id, period: 'day', number: 8, startsOn: today, ...fields }), id })
const story = (id, fields) => ({ id, date: today, title: id, text: '', photoIds: [], goal: null, ...fields })
/** Runs actions one after another, each given as [time, action]. */
const after = (data, ...steps) => steps.reduce((now, [at, action]) => update(now, { ...action, at }), data)
const log = (goalId, amount, day = today) => ({ type: 'log/set', day, goalId, amount })
const photo = (text) => `data:image/webp;base64,${text}`

/** Mixes both ways, checks that both devices agree and that mixing again changes nothing. */
function mix(a, b) {
  const merged = mergeData(a, b)
  expect(mergeData(b, a)).toEqual(merged)
  expect(mergeData(merged, b)).toEqual(merged)
  expect(mergeData(a, merged)).toEqual(merged)
  // What is mixed must survive the way to a file and to the next device.
  expect(readBackup(toBackup(merged)).data).toEqual(merged)
  return merged
}

const base = after(emptyData(), [10, { type: 'goal/add', goal: goal('water') }], [11, log('water', 2)])

describe('noting when things change', () => {
  it('notes only what changed', () => {
    expect(base.changed).toEqual({ ...emptyChanged(), goals: { water: 10 }, log: { [today]: { water: 11 } } })
    const next = after(base, [20, { type: 'profile/save', profile: { ...base.profile, name: 'Ann' } }])
    expect(next.changed.profile).toEqual({ name: 20 })
    expect(next.changed.log).toBe(base.changed.log)
  })

  it('notes progress that was taken back, and goals that are gone', () => {
    const cleared = after(base, [20, log('water', 0)])
    expect(cleared.log).toEqual({})
    expect(cleared.changed.log).toEqual({ [today]: { water: 20 } })
    const gone = after(cleared, [30, { type: 'goal/delete', id: 'water' }])
    expect(gone.changed).toEqual({ ...emptyChanged(), deleted: { water: 30 } })
  })

  it('counts a change as later even when the clock went back', () => {
    expect(after(base, [5, log('water', 3)]).changed.log[today].water).toBe(12)
  })

  it('leaves opened data as it came', () => {
    const opened = createDemoData(today)
    expect(update(base, { type: 'replace', data: opened, at: 50 })).toBe(opened)
  })
})

describe('mixing two devices', () => {
  it('keeps what each of them added', () => {
    const laptop = after(base, [20, log('water', 5)], [21, { type: 'goal/add', goal: goal('read') }])
    const phone = after(
      base,
      [22, { type: 'goal/add', goal: goal('gym') }],
      [23, log('gym', 1)],
      [24, { type: 'story/save', story: story('trip', { photoIds: ['p1'] }), photos: { p1: photo('AAAA') } }],
    )
    const both = mix(laptop, phone)
    expect(both.goals.map(({ id }) => id).sort()).toEqual(['gym', 'read', 'water'])
    expect(both.log).toEqual({ [today]: { water: 5, gym: 1 } })
    expect(both.stories).toHaveLength(1)
    expect(both.photos).toEqual({ p1: photo('AAAA') })
  })

  it('takes the later change of the same thing, also when it is smaller or empty', () => {
    const laptop = after(base, [20, log('water', 7)])
    expect(mix(laptop, after(base, [21, log('water', 3)])).log[today].water).toBe(3)
    expect(mix(laptop, after(base, [21, log('water', 0)])).log).toEqual({})
    const edit = (aim) => ({ type: 'goal/edit', id: 'water', today, fields: { ...goal('x'), aim, number: 8 } })
    expect(mix(after(base, [30, edit('Tea')]), after(base, [31, edit('Juice')])).goals[0].aim).toBe('Juice')
  })

  it('never brings back what was deleted, even when the other side changed it later', () => {
    const laptop = after(base, [20, { type: 'goal/delete', id: 'water' }])
    const both = mix(laptop, after(base, [30, log('water', 8)]))
    expect(both.goals).toEqual([])
    expect(both.log).toEqual({})

    const told = after(base, [12, { type: 'story/save', story: story('s', { photoIds: ['p'] }), photos: { p: photo('AA') } }])
    const untold = mix(told, after(told, [20, { type: 'story/delete', id: 's' }]))
    expect(untold.stories).toEqual([])
    expect(untold.photos).toEqual({})
  })

  it('mixes the profile field by field, so a bio typed on a new phone keeps the photo', () => {
    const laptop = after(base, [
      20,
      { type: 'profile/save', profile: { name: 'Anna', photo: photo('AAAA'), bio: 'Hello', gender: null, birthdate: null } },
    ])
    const phone = after(emptyData(), [30, { type: 'profile/save', profile: { ...emptyData().profile, bio: 'Hi' } }])
    expect(mix(laptop, phone).profile).toMatchObject({ name: 'Anna', photo: photo('AAAA'), bio: 'Hi' })
  })

  it('mixes reminders like goals, and each time by itself', () => {
    const save = (id, text, at) => ({ type: 'reminder/save', reminder: createReminder({ id, text, at }) })
    const shared = after(base, [12, save('gym', 'Start workout', '23:00')], [13, save('tea', 'Tea', '16:00')])
    const laptop = after(shared, [20, save('gym', 'Start workout', '22:00')], [
      21,
      { type: 'settings/set', settings: { evening: null } },
    ])
    const phone = after(
      shared,
      [22, { type: 'reminder/delete', id: 'tea' }],
      [23, save('gym', 'Workout', '22:30')],
      [24, { type: 'settings/set', settings: { morning: '07:00' } }],
    )
    const both = mix(laptop, phone)
    expect(both.reminders).toEqual([{ id: 'gym', text: 'Workout', at: '22:30', weekdays: null }])
    expect(both.settings).toMatchObject({ evening: null, morning: '07:00' })
    expect(both.changed.deleted).toEqual({ tea: 22 })
    expect(describeMerge(laptop, both).reminders).toEqual({ added: 0, edited: 1, deleted: 1 })
  })

  it('leaves two different names where they are, and mixes the rest', () => {
    const named = (name, at) => after(base, [at, { type: 'profile/save', profile: { name } }])
    const [ann, bob] = [named('Ann', 20), after(named('Bob', 30), [31, log('water', 6)])]
    expect(mergeData(ann, bob).profile.name).toBe('Ann')
    expect(mergeData(bob, ann).profile.name).toBe('Bob')
    expect(mergeData(ann, bob).log).toEqual(mergeData(bob, ann).log)
    expect(mix(ann, named('ann ', 30)).profile.name).toBe('ann ')
  })

  it('mixes data from before times were noted: the larger amount, the fuller text', () => {
    const old = (aim, amounts) => ({
      ...emptyData(),
      goals: [{ ...goal('water'), aim }],
      log: { [today]: amounts },
    })
    const both = mix(old('Water', { water: 5 }), { ...old('Drink water', { water: 8 }) })
    expect(both.goals[0].aim).toBe('Drink water')
    expect(both.log[today].water).toBe(8)
    expect(mix(createDemoData(today), emptyData())).toEqual(createDemoData(today))
  })

  it('does not touch photos or other parts when nothing is new', () => {
    const data = after(base, [12, { type: 'story/save', story: story('s', { photoIds: ['p'] }), photos: { p: photo('AA') } }])
    expect(mergeData(data, base).photos).toBe(data.photos)
  })

  it('agrees on both sides after many random changes', () => {
    let seed = 7
    const random = (below) => (seed = (seed * 48271) % 2147483647) % below
    const ids = ['a', 'b', 'c', 'd', 'e']
    for (let round = 0; round < 60; round += 1) {
      const devices = [base, base]
      for (let step = 0; step < 25; step += 1) {
        const which = random(2)
        const now = devices[which]
        const id = ids[random(ids.length)] + (random(3) ? '' : round)
        const exists = now.goals.some((item) => item.id === id)
        const action = !exists
          ? { type: 'goal/add', goal: goal(id, { number: 1 + random(9) }) }
          : random(8) === 0
            ? { type: 'goal/delete', id }
            : random(4) === 0
              ? { type: 'goal/stop', id, today: `2026-12-${14 + random(9)}` }
              : log(id, random(5), `2026-12-${14 + random(5)}`)
        if (!now.changed.deleted[id]) devices[which] = after(now, [100 + random(40), action])
        if (random(12) === 0) devices.fill(mix(...devices))
      }
      mix(...devices)
    }
  })
})

it('says what a sync changed', () => {
  const phone = after(
    base,
    [20, log('water', 4)],
    [21, log('water', 6, '2026-12-13')],
    [22, { type: 'goal/add', goal: goal('gym') }],
    [23, { type: 'story/save', story: story('s'), photos: {} }],
  )
  expect(describeMerge(base, mergeData(base, phone))).toEqual({
    logs: 2,
    goals: { added: 1, edited: 0, deleted: 0 },
    stories: { added: 1, edited: 0, deleted: 0 },
    reminders: { added: 0, edited: 0, deleted: 0 },
    profile: false,
  })
  expect(describeMerge(phone, mergeData(phone, base)).logs).toBe(0)
})
