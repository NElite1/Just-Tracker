import { describe, expect, it, vi } from 'vitest'
import { summarize } from '../data/backup.js'
import { createDemoData } from '../data/demo.js'
import { describeMerge, mergeData } from '../data/merge.js'
import { emptyData } from '../data/model.js'
import { exchange } from './exchange.js'
import { createLinkPair } from './testLink.js'

const photo = 'data:image/webp;base64,UklGRg=='
const withPhoto = () => {
  const data = createDemoData('2026-12-14')
  data.photos = { p1: photo }
  data.stories[0].photoIds = ['p1']
  return data
}

function device(id, data, more = {}) {
  const self = {
    data,
    me: { id, name: id },
    getData: () => self.data,
    findDevice: () => undefined,
    confirm: vi.fn(async () => true),
    apply: vi.fn(async (theirs) => {
      const before = self.data
      self.data = mergeData(before, theirs)
      return describeMerge(before, self.data)
    }),
    ...more,
  }
  return self
}

/** A device that stops with a problem closes the connection, as the app does. */
const run = (a, b, links = createLinkPair()) =>
  Promise.allSettled(
    [a, b].map((self, index) =>
      exchange(links[index], self).catch(async (problem) => {
        await new Promise((resolve) => setTimeout(resolve, 10))
        links.cut()
        throw problem
      }),
    ),
  )

it('leaves both devices with the same data', async () => {
  const [laptop, phone] = [device('laptop', withPhoto()), device('phone', emptyData())]
  const [one, two] = await run(laptop, phone)
  expect(phone.data).toEqual(laptop.data)
  expect(phone.data.photos).toEqual({ p1: photo })
  expect(summarize(phone.data)).toEqual(summarize(withPhoto()))
  expect(one.value).toMatchObject({ other: { id: 'phone' }, confirmed: true, result: { logs: 0 } })
  expect(two.value.result.goals.added).toBe(19)
  expect(one.value.secret).toMatch(/^[0-9a-f]{64}$/)
  expect(two.value.secret).toBe(one.value.secret)
})

it('asks only the first time, shows who it is, and does not send photos twice', async () => {
  const secret = 'ab'.repeat(32)
  const knows = { findDevice: () => ({ secret }) }
  const [laptop, phone] = [device('laptop', withPhoto()), device('phone', withPhoto())]
  laptop.data.profile.name = 'Ann'
  phone.data.profile.name = 'ann'
  await run(laptop, phone)
  expect(phone.confirm).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'laptop', person: 'Ann', holds: summarize(laptop.data) }),
    null,
  )

  const links = createLinkPair()
  const sent = vi.spyOn(links[0], 'send')
  const [again, there] = [device('laptop', laptop.data, knows), device('phone', phone.data, knows)]
  const [one] = await run(again, there, links)
  expect(again.confirm).not.toHaveBeenCalled()
  expect(one.value.secret).toBe(secret)
  const { file } = sent.mock.calls.map(([message]) => message).find(({ type }) => type === 'data')
  expect(file).not.toContain(photo)
  expect(there.data.photos).toEqual({ p1: photo })
})

describe('two different names', () => {
  const secret = 'ab'.repeat(32)
  const named = (id, name, more) => {
    const data = createDemoData('2026-12-14')
    data.profile.name = name
    return device(id, data, more)
  }

  it('are asked about even when the devices know each other, and one answer reaches the other', async () => {
    const knows = { findDevice: () => ({ secret }) }
    const [laptop, phone] = [named('laptop', 'Ann', knows), named('phone', 'Анна', knows)]
    const [one, two] = await run(laptop, phone)
    expect(laptop.confirm).toHaveBeenCalledWith(expect.anything(), { here: 'Ann', there: 'Анна' })
    expect(phone.confirm).toHaveBeenCalledWith(expect.anything(), { here: 'Анна', there: 'Ann' })
    expect([laptop.data.profile.name, phone.data.profile.name]).toEqual(['Ann', 'Анна'])

    const heard = two.value.hearName()
    await one.value.tellName('Ann')
    expect(await heard).toBe('Ann')
    // Only one of the two names can come back.
    const strange = one.value.hearName()
    await two.value.tellName('Somebody else')
    expect(await strange).toBe(null)
  })

  it('are left alone once the user chose to keep both, until one of them changes', async () => {
    const knows = (here, there) => ({ findDevice: () => ({ secret, keptNames: { here, there } }) })
    const [laptop, phone] = [named('laptop', 'Ann', knows('Ann', 'Bob')), named('phone', 'Bob', knows('Bob', 'Ann'))]
    const [one] = await run(laptop, phone)
    expect(laptop.confirm).not.toHaveBeenCalled()
    expect(one.value.names).toBe(null)

    const [again, other] = [named('laptop', 'Ann', knows('Ann', 'Bob')), named('phone', 'Carl', knows('Bob', 'Ann'))]
    await run(again, other)
    expect(again.confirm).toHaveBeenCalledWith(expect.anything(), { here: 'Ann', there: 'Carl' })
  })
})

describe('changes nothing', () => {
  const expectUntouched = (...devices) => devices.forEach((item) => expect(item.apply).not.toHaveBeenCalled())

  it('when one side says no', async () => {
    const [a, b] = [device('a', withPhoto(), { confirm: async () => false }), device('b', emptyData())]
    const links = createLinkPair()
    const sent = vi.spyOn(links[0], 'send')
    const [no, told] = await run(a, b, links)
    expect(no.value).toBe(null)
    expect(told.reason.message).toMatch(/stopped the sync/)
    expect(sent.mock.calls.map(([{ type }]) => type)).toEqual(['hello', 'stop'])
    expectUntouched(a, b)
  })

  it('when the connection is lost while asking', async () => {
    const links = createLinkPair()
    const [a, b] = [device('a', withPhoto(), { confirm: () => new Promise(() => {}) }), device('b', emptyData())]
    setTimeout(links.cut, 20)
    const [one, two] = await run(a, b, links)
    expect(one.reason.message).toMatch(/connection was lost/)
    expect(two.reason.message).toMatch(/connection was lost/)
    expectUntouched(a, b)
  })

  it.each([
    ['damaged data', (message) => message.type === 'data' && { ...message, file: message.file.slice(0, 900) }, /damaged/],
    ['an older app', (message) => message.type === 'hello' && { ...message, version: 2 }, /older/],
    ['a newer app', (message) => message.type === 'hello' && { ...message, version: 99 }, /newer/],
    ['a wrong clock', (message) => message.type === 'hello' && { ...message, now: message.now - 3_600_000 }, /clocks/],
    ['something else', (message) => message.type === 'hello' && { ...message, app: 'other' }, /not running/],
    ['itself', (message) => message.type === 'hello' && { ...message, id: 'b' }, /same device/],
  ])('when it meets %s', async (_name, change, reason) => {
    const links = createLinkPair((message, from) => (from === 0 && change(message)) || message)
    const [a, b] = [device('a', withPhoto()), device('b', emptyData())]
    const [, two] = await run(a, b, links)
    expect(two.reason.message).toMatch(reason)
    expectUntouched(b)
  })
})

it('says when the other device may not have finished', async () => {
  const links = createLinkPair((message) => {
    if (message.type !== 'done') return message
    links.cut()
    return null
  })
  const [one] = await run(device('a', withPhoto()), device('b', emptyData()), links)
  expect(one.value.confirmed).toBe(false)
})
