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
    expect(broken((file) => (file.version = 2))).toThrow(/newer/)
  })

  it('damaged files, naming the part', () => {
    expect(broken((file) => delete file.goals)).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].period = 'decade'))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].numbers = []))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].numbers[0].value = 0))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].startsOn = '2026-02-30'))).toThrow(/goals/)
    expect(broken((file) => (file.goals[1].id = file.goals[0].id))).toThrow(/goals/)
    expect(broken((file) => (file.goals[0].id = '__proto__'))).toThrow(/goals/)
    expect(broken((file) => (file.log = []))).toThrow(/progress/)
    expect(broken((file) => (file.log['2026-99-99'] = {}))).toThrow(/progress/)
    expect(broken((file) => (file.log['2026-12-14'].water = 'many'))).toThrow(/progress/)
    expect(broken((file) => (file.stories[0].date = 'yesterday'))).toThrow(/stories/)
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

it('sums a document up', () => {
  expect(summarize(emptyData())).toEqual({ goals: 0, days: 0, stories: 0, photos: 0 })
  expect(summarize(full())).toMatchObject({ goals: 14, stories: 3, photos: 2 })
})
