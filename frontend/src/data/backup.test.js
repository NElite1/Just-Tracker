import { describe, expect, it } from 'vitest'
import { BackupError, readBackup, summarize, toBackup } from './backup.js'
import { createDemoData } from './demo.js'
import { emptyData } from './model.js'

const photo = 'data:image/webp;base64,UklGRg=='
const full = () => {
  const data = createDemoData('2026-12-14')
  data.profile.photo = photo
  data.profile.gender = 'female'
  data.settings.weekStart = 'sunday'
  data.settings.morning = '07:30'
  data.settings.evening = null
  data.goals[0].times = [
    { start: '10:00', end: '10:30', weekdays: null },
    { start: '23:00', end: '00:30', weekdays: [0, 6] },
  ]
  data.reminders = [{ id: 'r1', text: 'Start workout', at: '23:00', weekdays: [1, 3] }]
  data.photos = { p1: photo }
  data.stories[0].photoIds = ['p1']
  return data
}
const broken = (change) => {
  const file = JSON.parse(toBackup(full()))
  change(file)
  return () => readBackup(JSON.stringify(file))
}

it('gives back exactly what was saved', () => {
  const data = full()
  const { data: opened, savedAt } = readBackup(toBackup(data, new Date('2026-12-14T10:00:00Z')))
  expect(opened).toEqual(data)
  expect(savedAt.toISOString()).toBe('2026-12-14T10:00:00.000Z')
  expect(readBackup(toBackup(emptyData())).data).toEqual(emptyData())
})

describe('refuses, with a reason,', () => {
  it('files that are not ours', () => {
    expect(() => readBackup('not json')).toThrow(/can’t be read/)
    expect(() => readBackup('')).toThrow(BackupError)
    expect(() => readBackup('[]')).toThrow(/not a Just-Tracker file/)
    expect(() => readBackup('{"goals":[]}')).toThrow(/not a Just-Tracker file/)
    expect(() => readBackup('null')).toThrow(/not a Just-Tracker file/)
  })

  it('files from a newer app', () => {
    expect(broken((file) => (file.version = 99))).toThrow(/newer/)
  })

  it('damaged files, naming the part', () => {
    expect(broken((file) => delete file.goals)).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].period = 'decade'))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].numbers = []))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].numbers[0].value = 0))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].startsOn = '2026-02-30'))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].movedFrom = 'last week'))).toThrow(/goals/)
    expect(broken((file) => (file.goals[1].id = file.goals[0].id))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].id = '__proto__'))).toThrow(/goals/)
    expect(broken((file) => (file.log = []))).toThrow(/progress/)
    expect(broken((file) => (file.log['2026-99-99'] = {}))).toThrow(/progress/)
    expect(broken((file) => (file.log['2026-12-14'].water = 'many'))).toThrow(/progress/)
    expect(broken((file) => (file.stories[0].date = 'yesterday'))).toThrow(/stories/)
    expect(broken((file) => (file.reminders[0].at = '25:00'))).toThrow(/reminders/)
    expect(broken((file) => (file.reminders[0].text = ' '))).toThrow(/reminders/)
    expect(broken((file) => file.reminders.push(file.reminders[0]))).toThrow(/reminders/)
  })

  it('pictures that point to a website', () => {
    expect(broken((file) => (file.photos.p1 = 'https://example.com/track.png'))).toThrow(/photos/)
    expect(broken((file) => (file.photos.p1 = 'data:image/svg+xml;base64,AAAA'))).toThrow(/photos/)
  })
})

it('drops what cannot be shown without refusing the file', () => {
  const opened = broken((file) => {
    file.log['2026-12-14'].ghost = 4
    file.stories[0].photoIds.push('missing')
    file.profile.photo = 'https://example.com/me.png'
    file.profile.gender = 'something'
    file.extra = { hello: true }
  })().data
  expect(opened.log['2026-12-14'].ghost).toBeUndefined()
  expect(opened.stories[0].photoIds).toEqual(['p1'])
  expect(opened.profile).toMatchObject({ photo: null, gender: null })
  expect(opened.extra).toBeUndefined()
})

it('reads times that make no sense as none, or as the usual ones', () => {
  const { data } = broken((file) => {
    const byId = (id) => file.goals.find((goal) => goal.id === id)
    for (const goal of file.goals) goal.times = []
    file.goals[0].times = [{ start: '9:5' }, null, 'noon', { start: '10:00', end: '25:00' }]
    byId('gym').times = [{ start: '10:00', end: null, weekdays: null }]
    byId('read').times = 'late'
    byId('business').times = [{ start: '08:00', end: '08:00', weekdays: [2, 9, 4] }, { start: '09:00', weekdays: [2] }]
    file.settings.evening = 'late'
    file.settings.morning = '24:00'
    file.reminders[0].weekdays = [9]
  })()
  expect(data.goals.filter((goal) => goal.times.length).map(({ id, times }) => [id, times])).toEqual([
    ['water', [{ start: '10:00', end: null, weekdays: null }]],
    ['business', [{ start: '08:00', end: null, weekdays: null }]],
  ])
  expect(data.settings).toEqual({ ...emptyData().settings, weekStart: 'sunday' })
  expect(data.reminders[0].weekdays).toBe(null)
})

it('opens a version 3 file, from before reminders', () => {
  const { data } = broken((file) => {
    file.version = 3
    delete file.reminders
    file.settings = { weekStart: 'sunday' }
    for (const goal of file.goals) delete goal.times
    delete file.changed.reminders
  })()
  expect(data.version).toBe(5)
  expect(data.reminders).toEqual([])
  expect(data.settings).toEqual({ weekStart: 'sunday', evening: '21:00', morning: null, week: null })
  expect(data.goals[0].times).toEqual([])
  expect(data.changed).toEqual(emptyData().changed)
})

it('opens a version 4 file, where a goal had only the time it reminds at', () => {
  const { data } = broken((file) => {
    file.version = 4
    for (const goal of file.goals) {
      delete goal.times
      goal.remindAt = { water: '10:00', gym: '11:00', read: 'late' }[goal.id] ?? null
    }
  })()
  expect(data.goals[0]).toMatchObject({ id: 'water', times: [{ start: '10:00', end: null, weekdays: null }] })
  expect(data.goals.slice(1).every(({ times }) => times.length === 0)).toBe(true)
  expect(data.goals.some((goal) => 'remindAt' in goal)).toBe(false)
})

it('sums a document up', () => {
  expect(summarize(emptyData())).toEqual({ goals: 0, days: 0, stories: 0, photos: 0 })
  expect(summarize(full())).toMatchObject({ goals: 19, stories: 3, photos: 2 })
})

describe('weekdays and moved dates', () => {
  const goalOf = (file, id) => file.data.goals.find((goal) => goal.id === id)

  it('keeps them', () => {
    const opened = broken((file) => {
      file.goals.find((goal) => goal.id === 'dentist').movedFrom = '2026-12-10'
    })()
    expect(goalOf(opened, 'business').weekdays).toEqual([2])
    expect(goalOf(opened, 'weekend').weekdays).toEqual([0, 6])
    expect(goalOf(opened, 'dentist').movedFrom).toBe('2026-12-10')
  })

  it('drops weekdays that make no sense, and a move on a goal that repeats', () => {
    const opened = broken((file) => {
      const byId = (id) => file.goals.find((goal) => goal.id === id)
      byId('business').weekdays = [2, 8]
      byId('social').weekdays = [3, 3]
      byId('gym').weekdays = [1]
      byId('water').movedFrom = '2026-12-10'
    })()
    expect(goalOf(opened, 'business').weekdays).toBe(null)
    expect(goalOf(opened, 'social').weekdays).toBe(null)
    expect(goalOf(opened, 'gym').weekdays).toBe(null)
    expect(goalOf(opened, 'water').movedFrom).toBe(null)
  })

  it('opens a version 1 file, which has neither', () => {
    const opened = broken((file) => {
      file.version = 1
      for (const goal of file.goals) {
        delete goal.weekdays
        delete goal.movedFrom
      }
    })()
    expect(opened.data.version).toBe(5)
    expect(goalOf(opened, 'water')).toMatchObject({ weekdays: null, movedFrom: null })
  })
})
