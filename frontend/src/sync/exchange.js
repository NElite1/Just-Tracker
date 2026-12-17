// What two connected devices say to each other, the same on both sides and
// over any link: hello, agree, send, mix, done. Nothing on this device changes
// before the other's data has arrived in full and passed every check.

import { BackupError, readBackup, summarize, toBackup } from '../data/backup.js'
import { areNamesKept } from '../data/devices.js'
import { VERSION } from '../data/model.js'
import { namesDiffer } from '../data/names.js'
import { createSecret } from './code.js'

const APP = 'just-tracker'
const PROTOCOL = 1
const MINUTE = 60_000
const MAX_CLOCK_DIFFERENCE = 5 * MINUTE
const MAX_PERSON = 80

/** A reason to stop, in words for the user. */
export class SyncError extends Error {}

const LOST = 'The connection was lost. Nothing changed on this device.'

/** Messages by name, kept until somebody asks for them. */
function createInbox(link) {
  const arrived = new Map()
  const waiting = new Map()
  let failure = null

  const fail = (error) => {
    failure ??= error
    waiting.forEach(({ reject }) => reject(failure))
    waiting.clear()
  }
  link.onMessage((message) => {
    const type = message?.type
    if (typeof type !== 'string') return
    if (type === 'stop') return fail(new SyncError('The other device stopped the sync. Nothing changed.'))
    if (waiting.has(type)) {
      waiting.get(type).resolve(message)
      waiting.delete(type)
    } else arrived.set(type, message)
  })
  link.onClose(() => fail(new SyncError(LOST)))

  return (type) => {
    if (arrived.has(type)) {
      const message = arrived.get(type)
      arrived.delete(type)
      return Promise.resolve(message)
    }
    if (failure) return Promise.reject(failure)
    return new Promise((resolve, reject) => waiting.set(type, { resolve, reject }))
  }
}

const text = (value, length) => (typeof value === 'string' ? value.trim().slice(0, length) : '')
const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : 0)

function readHello(hello, me, now) {
  if (hello.app !== APP || !/^[a-z0-9]{1,64}$/i.test(hello.id)) {
    throw new SyncError('The other device is not running Just-Tracker.')
  }
  if (hello.protocol > PROTOCOL || hello.version > VERSION) {
    throw new SyncError('The other device has a newer Just-Tracker. Reload the app here, then sync again.')
  }
  if (hello.protocol < PROTOCOL || hello.version < VERSION) {
    throw new SyncError('The other device has an older Just-Tracker. Reload the app there, then sync again.')
  }
  if (hello.id === me.id) throw new SyncError('This is the same device. Use the code on your other one.')
  // The later change wins, which only works when both agree on the time.
  const difference = Math.abs(hello.now - now)
  if (!(difference <= MAX_CLOCK_DIFFERENCE)) {
    throw new SyncError('The clocks of these devices don’t agree. Set the right date and time on both, then sync again.')
  }
  const { goals, days, stories, photos } = hello.holds ?? {}
  return {
    id: hello.id,
    name: text(hello.name, 40) || 'Other device',
    person: text(hello.person, MAX_PERSON),
    holds: { goals: count(goals), days: count(days), stories: count(stories), photos: count(photos) },
    photoIds: new Set(Array.isArray(hello.photoIds) ? hello.photoIds : []),
  }
}

/**
 * Runs a whole sync over `link`.
 * - `me`: { id, name } of this device
 * - `getData()`: the data as it is at that moment
 * - `findDevice(id)`: the remembered device, if any
 * - `confirm(other, names)`: asks the user, the first time two devices meet and
 *   whenever the names in their profiles differ
 * - `apply(theirs, other)`: mixes it in and gives back what changed
 *
 * Gives back { other, secret, result, confirmed, names, tellName, hearName }, or
 * null when the user said no. `confirmed` is false when the connection ended
 * before the other device said that it was done too. `names` is { here, there }
 * when they differ. One answer about them, from either device, counts for both:
 * a name, or null to keep the two.
 */
export async function exchange(link, options) {
  const { me, getData, findDevice, confirm, apply, onWaiting = () => {}, onMixing = () => {}, now = Date.now } = options
  const next = createInbox(link)
  const mine = getData()
  await link.send({
    type: 'hello',
    app: APP,
    protocol: PROTOCOL,
    version: VERSION,
    id: me.id,
    name: me.name,
    person: text(mine.profile.name, MAX_PERSON),
    now: now(),
    holds: summarize(mine),
    photoIds: Object.keys(mine.photos),
  })
  const other = readHello(await next('hello'), me, now())

  const known = findDevice(other.id)
  const pair = { here: text(mine.profile.name, MAX_PERSON), there: other.person }
  const names = namesDiffer(pair.here, pair.there) && !areNamesKept(known, pair.here, pair.there) ? pair : null
  // Either the user answers here, or the connection ends first.
  const ended = next('ended')
  ended.catch(() => {})
  if ((!known || names) && !(await Promise.race([confirm(other, names), ended]))) {
    await link.send({ type: 'stop' })
    return null
  }
  onWaiting(other)

  // One of the two has to choose the key they will know each other by.
  const chooses = me.id < other.id
  const secret = chooses ? (known?.secret ?? createSecret()) : null
  await link.send({ type: 'ready', secret })
  const ready = await next('ready')
  if (!chooses && !/^[0-9a-f]{64}$/.test(ready.secret)) throw new SyncError('The other device sent something wrong.')
  onMixing(other)

  const data = getData()
  const photos = Object.fromEntries(Object.entries(data.photos).filter(([id]) => !other.photoIds.has(id)))
  // Not waited for: both send at the same time.
  const sent = link.send({ type: 'data', file: toBackup({ ...data, photos }) })
  sent.catch(() => {})

  const { file } = await next('data')
  let theirs
  try {
    theirs = readBackup(file, getData().photos).data
  } catch (error) {
    if (!(error instanceof BackupError)) throw error
    throw new SyncError('What the other device sent is damaged, so nothing changed here. Sync again.')
  }
  const result = await apply(theirs, other)

  let confirmed = true
  try {
    await sent
    await link.send({ type: 'done' })
    await next('done')
  } catch {
    confirmed = false
  }
  return {
    other,
    secret: secret ?? ready.secret,
    result,
    confirmed,
    names,
    tellName: (name) => link.send({ type: 'name', name }),
    async hearName() {
      const { name } = await next('name')
      return [pair.here, pair.there].includes(name) ? name : null
    },
  }
}
