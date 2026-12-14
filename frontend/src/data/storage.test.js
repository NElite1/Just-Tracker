import { beforeEach, expect, it, vi } from 'vitest'
import { clear, createStore, entries } from 'idb-keyval'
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
  expect(Object.keys(await stored()).sort()).toEqual(['log', 'version'])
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

it('refuses to open data from a newer app, so it cannot spoil it', async () => {
  const storage = createBrowserStorage()
  await storage.save({ ...(await storage.load()), version: 99 })
  await expect(createBrowserStorage().load()).rejects.toThrow(/newer/)
})
