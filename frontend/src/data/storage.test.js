import { beforeEach, expect, it, vi } from 'vitest'
import { clear, createStore, entries, setMany } from 'idb-keyval'
import { createGoal, emptyData } from './model.js'
import { createBrowserStorage } from './storage.js'

const store = createStore('just-tracker', 'data')
const stored = async () => Object.fromEntries(await entries(store))
beforeEach(() => clear(store))

it('starts empty and brings back what was saved', async () => {
  const storage = createBrowserStorage()
  const first = await storage.load()
  expect(first).toEqual(emptyData())

  const goal = createGoal({ aim: 'Read', period: 'day', number: 20, startsOn: '2026-12-14' })
  await storage.save({ ...first, goals: [goal] })
  expect(await createBrowserStorage().load()).toEqual({ ...emptyData(), goals: [goal] })
})

it('writes only the parts that changed', async () => {
  const storage = createBrowserStorage()
  const first = await storage.load()
  await storage.save({ ...first, log: { '2026-12-14': { a: 1 } } })
  expect(Object.keys(await stored()).sort()).toEqual(['log', 'revision', 'version'])
})

it('tells other tabs, and loading after that does not save again', async () => {
  const here = createBrowserStorage()
  const there = createBrowserStorage()
  await there.load()
  const heard = vi.fn()
  there.onChange(heard)

  await here.save({ ...(await here.load()), log: { '2026-12-14': { a: 1 } } })
  await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce())

  const reloaded = await there.load()
  expect(reloaded.log).toEqual({ '2026-12-14': { a: 1 } })
  const heardHere = vi.fn()
  here.onChange(heardHere)
  await there.save(reloaded)
  await new Promise((resolve) => setTimeout(resolve, 30))
  expect(heardHere).not.toHaveBeenCalled()
})

it('reads what earlier versions saved, and writes it whole with the first save', async () => {
  const { times: _none, ...old } = createGoal({ aim: 'Read', period: 'day', number: 20, startsOn: '2026-12-14' })
  const work = { ...old, id: 'work', remindAt: '10:00' }
  const changed = { goals: { [old.id]: 5 }, stories: {}, log: {}, profile: {}, settings: {}, deleted: {} }
  await setMany(
    Object.entries({ version: 3, goals: [old, work], settings: { weekStart: 'sunday' }, changed }),
    store,
  )
  const storage = createBrowserStorage()
  const opened = await storage.load()
  expect(opened).toEqual({
    ...emptyData(),
    goals: [
      { ...old, times: [] },
      { ...old, id: 'work', times: [{ start: '10:00', end: null, weekdays: null }] },
    ],
    settings: { ...emptyData().settings, weekStart: 'sunday' },
    changed: { ...emptyData().changed, goals: { [old.id]: 5 } },
  })

  await storage.save(opened)
  expect(await stored()).toMatchObject({ version: 5, goals: [{ times: [] }, { id: 'work' }], settings: { evening: '21:00' } })
  expect(await createBrowserStorage().load()).toEqual(opened)
})

it('notices when someone else has saved, and only then', async () => {
  const here = createBrowserStorage()
  const there = createBrowserStorage()
  const data = await here.load()
  expect(await here.isBehind()).toBe(false)
  await here.save({ ...data, log: { '2026-12-14': { a: 1 } } })
  expect(await here.isBehind()).toBe(false)

  await there.save({ ...(await there.load()), log: { '2026-12-14': { a: 2 } } })
  expect(await here.isBehind()).toBe(true)
  expect((await here.load()).log).toEqual({ '2026-12-14': { a: 2 } })
  expect(await here.isBehind()).toBe(false)
})

it('refuses to open data from a newer app, so it cannot spoil it', async () => {
  const storage = createBrowserStorage()
  await storage.save({ ...(await storage.load()), version: 99 })
  await expect(createBrowserStorage().load()).rejects.toThrow(/newer/)
})
