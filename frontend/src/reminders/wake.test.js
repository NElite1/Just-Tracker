// The notifications as a whole: what the open app and the service worker do,
// with the real storage and a stand-in for the browser's notifications.

import { clear, createStore } from 'idb-keyval'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createGoal, createReminder, emptyData } from '../data/model.js'
import { update } from '../data/reducer.js'
import { createBrowserStorage } from '../data/storage.js'
import { momentOf } from '../lib/dates.js'
import { changeDevice, readDevice } from './device.js'
import { press } from './press.js'
import { createRegistration } from './testRegistration.js'
import { quiet, wake } from './wake.js'

const today = '2026-06-10'
const tomorrow = '2026-06-11'
const at = (time, day = today) => momentOf(day, time)
const goal = (id, aim, fields) => ({
  ...createGoal({ aim, period: 'day', number: 1, startsOn: '2026-06-01', ...fields }),
  id,
})
const starts = (start, end = null, weekdays = null) => ({ start, end, weekdays })
const water = goal('water', 'Drink water', { number: 8 })
const work = goal('work', 'Be at work', { times: [starts('10:00')] })
const gym = goal('gym', 'Workout', { times: [starts('23:00')] })
const plan = { ...emptyData(), goals: [water, work, gym] }

let registration
let badge
beforeEach(async () => {
  await Promise.all([
    clear(createStore('just-tracker', 'data')),
    clear(createStore('just-tracker-reminders', 'device')),
  ])
  await changeDevice({ on: true })
  registration = createRegistration()
  badge = null
  vi.stubGlobal('Notification', { permission: 'granted' })
  navigator.setAppBadge = async (count) => (badge = count)
  navigator.clearAppBadge = async () => (badge = 0)
  return () => {
    vi.unstubAllGlobals()
    delete navigator.setAppBadge
    delete navigator.clearAppBadge
  }
})

const wakeAt = (time, data = plan, options) => wake({ registration, data, now: at(time), ...options })
const log = (data, goalId, amount, time = '12:00') =>
  update(data, { type: 'log/set', day: today, goalId, amount, at: at(time).getTime() })

describe('ringing', () => {
  it('rings each reminder once, with two windows open', async () => {
    const data = { ...plan, reminders: [createReminder({ id: 'r', text: 'Call Ann', at: '10:00' })] }
    await Promise.all([wakeAt('10:00', data), wakeAt('10:00', data)])
    await wakeAt('10:01', data)
    expect(registration.heard().sort()).toEqual(['Be at work', 'Call Ann'])
    expect(registration.see('goal-work')).toEqual(['Be at work', 'Planned for 10:00.', ['Done']])
    expect(registration.see('own-r')).toEqual(['Call Ann', 'Your reminder for 10:00.', []])
  })

  it('stays silent when this device is off or notifications are not allowed', async () => {
    await changeDevice({ on: false })
    await wakeAt('10:00')
    await changeDevice({ on: true })
    vi.stubGlobal('Notification', { permission: 'denied' })
    await wakeAt('10:00')
    expect(registration.tags()).toEqual([])
    expect(badge).toBe(null)
  })

  it('does not ring for a goal that was done in time, also when it is opened again', async () => {
    const done = log(plan, 'work', 1, '09:50')
    await wakeAt('10:00', done)
    await wakeAt('10:05', log(done, 'work', 0, '10:04'))
    expect(registration.heard()).toEqual([])
  })

  it('takes a reminder back once its goal is done in the app', async () => {
    await wakeAt('10:00')
    await wakeAt('10:02', log(plan, 'work', 1, '10:02'))
    expect(registration.tags()).toEqual([])
  })

  it('shows a late one without a sound when the user is already in the app', async () => {
    await wakeAt('21:40', plan, { inView: true })
    expect(registration.heard()).toEqual([])
    expect(registration.tags()).toEqual(['today'])
    await wakeAt('23:00', plan, { inView: true })
    expect(registration.heard()).toEqual(['Workout'])
  })
})

describe('the Today notification', () => {
  it('comes with a sound at the evening check, then follows what is logged in silence', async () => {
    await wakeAt('20:59')
    expect(registration.see('today')).toBeUndefined()
    await wakeAt('21:00')
    expect(registration.heard()).toEqual(['3 goals for today'])

    await wakeAt('21:05', log(plan, 'water', 8))
    expect(registration.see('today')).toEqual([
      '1 of 3 done today',
      '▸ 10:00 Be at work\n23:00 Workout',
      ['Done', 'Next ▸'],
    ])
    expect(registration.heard()).toEqual([])
  })

  it('stays all day when it is kept, until it is swiped away, and is back the next day', async () => {
    await changeDevice({ keepToday: true })
    await wakeAt('08:00')
    expect(registration.see('today')[0]).toBe('3 goals for today')
    registration.swipe('today')
    await changeDevice({ away: today }) // what the service worker does on a swipe
    await wakeAt('08:10', log(plan, 'water', 1))
    expect(registration.see('today')).toBeUndefined()

    await wake({ registration, data: plan, now: at('00:01', tomorrow) })
    expect(registration.get('today').data.day).toBe(tomorrow)
  })

  it('does not touch the notification when nothing in it changed', async () => {
    await changeDevice({ keepToday: true })
    await wakeAt('08:00')
    const show = vi.spyOn(registration, 'showNotification')
    await wakeAt('08:01')
    expect(show).not.toHaveBeenCalled()
  })

  it('goes away after its day when it is not kept, and when there are no goals', async () => {
    await wakeAt('21:00')
    await wake({ registration, data: plan, now: at('00:01', tomorrow) })
    expect(registration.see('today')).toBeUndefined()
    await changeDevice({ keepToday: true })
    await wakeAt('22:00')
    await wakeAt('22:01', { ...plan, goals: [] })
    expect(registration.tags()).toEqual([])
  })

  it('asks for a plan in the morning of an empty day, and becomes the list once there is one', async () => {
    const empty = { ...emptyData(), settings: { ...emptyData().settings, morning: '08:00' } }
    await wakeAt('08:00', empty)
    expect(registration.heard()).toEqual(['What will you do today?'])
    expect(registration.get('today').data.to).toBe('#/plan')
    await wakeAt('08:01', empty)
    expect(registration.tags()).toEqual(['today'])
    await wakeAt('08:05', { ...empty, goals: [water] })
    expect(registration.see('today')).toEqual(['1 goal for today', '▸ Drink water 0/8', ['+1']])
  })

  it('puts the number of open goals on the icon', async () => {
    await wakeAt('08:00')
    expect(badge).toBe(3)
    await wakeAt('08:01', log(log(log(plan, 'water', 8), 'work', 1), 'gym', 1))
    expect(badge).toBe(0)
  })

  it('takes everything back when notifying is turned off', async () => {
    await wakeAt('21:00')
    await quiet(registration)
    expect(registration.tags()).toEqual([])
    expect(badge).toBe(0)
  })
})

describe('the buttons, with the app closed', () => {
  const storage = createBrowserStorage()
  const pressOn = (tag, action, now) =>
    press({ registration, storage, notification: registration.get(tag), action, now })
  beforeEach(async () => {
    await storage.load()
    await storage.save(plan)
  })

  it('logs the marked goal, goes on to the next, and follows the log', async () => {
    await wakeAt('21:00')
    await pressOn('today', 'next', at('21:01'))
    expect(registration.see('today')[1]).toBe('▸ 23:00 Workout\n10:00 Be at work\nDrink water 0/8')
    await pressOn('today', 'next', at('21:01'))
    await pressOn('today', 'log', at('21:02'))
    await pressOn('today', 'log', at('21:02'))
    expect(registration.see('today')).toEqual([
      '3 goals for today',
      '▸ Drink water 2/8\n10:00 Be at work\n23:00 Workout',
      ['+1', 'Next ▸'],
    ])
    await pressOn('today', 'next', at('21:03'))
    await pressOn('today', 'log', at('21:03'))
    expect(registration.see('today')[1]).toBe('▸ 23:00 Workout\nDrink water 2/8')

    const saved = await createBrowserStorage().load()
    expect(saved.log).toEqual({ [today]: { water: 2, work: 1 } })
    // Noted with its time, so the next sync takes it along.
    expect(saved.changed.log[today].work).toBe(at('21:03').getTime())
    expect(registration.heard()).toEqual(['3 goals for today'])
  })

  it('counts quick presses one after another', async () => {
    await wakeAt('21:00', { ...plan, goals: [water] })
    const notification = registration.get('today')
    const tap = () => press({ registration, storage, notification, action: 'log', now: at('21:01') })
    await Promise.all([tap(), tap(), tap()])
    expect((await storage.load()).log).toEqual({ [today]: { water: 3 } })
  })

  it('shows the list again even where pressing takes it away, or it was kept off', async () => {
    await wakeAt('21:00')
    const notification = registration.get('today')
    registration.swipe('today')
    await changeDevice({ away: today })
    await press({ registration, storage, notification, action: 'log', now: at('21:01') })
    expect(registration.see('today')[0]).toBe('1 of 3 done today')
    expect((await readDevice()).away).toBe(null)
  })

  it('logs nothing from the list of yesterday, only brings it to today', async () => {
    await wakeAt('21:00')
    await pressOn('today', 'log', at('07:00', tomorrow))
    expect((await storage.load()).log).toEqual({})
    expect(registration.get('today').data.day).toBe(tomorrow)
    await pressOn('today', 'log', at('07:01', tomorrow))
    expect((await storage.load()).log).toEqual({ [tomorrow]: { work: 1 } })
  })

  it('logs from the reminder of one goal, and takes it away once the goal is done', async () => {
    await wakeAt('10:00')
    await pressOn('goal-work', 'log', at('10:01'))
    expect((await storage.load()).log).toEqual({ [today]: { work: 1 } })
    expect(registration.tags()).toEqual([])

    const tea = { ...plan, goals: [{ ...water, number: 2, numbers: [{ from: '2026-06-01', value: 2 }], times: [starts('15:00')] }] }
    await storage.save(tea)
    await wakeAt('15:00', tea)
    await pressOn('goal-water', 'log', at('15:01'))
    expect(registration.see('goal-water')[1]).toBe('Planned for 15:00. 1 of 2 so far.')
    await pressOn('goal-water', 'log', at('15:02'))
    expect(registration.tags()).toEqual([])
  })

  it('counts a reminder pressed after midnight for its own day, and says so', async () => {
    await wakeAt('23:00')
    await pressOn('goal-gym', 'log', at('00:20', tomorrow))
    expect((await storage.load()).log).toEqual({ [today]: { gym: 1 } })
    expect(registration.see('goal-gym')).toEqual(['Workout', 'Logged for Wednesday 10 June.', []])
  })

  it('does nothing bad when the goal was deleted or done meanwhile', async () => {
    await wakeAt('10:00')
    await storage.save({ ...plan, goals: [water] })
    await pressOn('goal-work', 'log', at('10:05'))
    expect((await storage.load()).log).toEqual({})
    expect(registration.tags()).toEqual([])
  })
})
