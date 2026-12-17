// One sync from start to end, as the dialog shows it. Kept outside React, like
// the linked file, so any screen can open it and it goes on when the screen
// under it changes.

import { useSyncExternalStore } from 'react'
import { readBackup, summarize, toBackup } from '../data/backup.js'
import {
  findDevice,
  keepBefore,
  keepNames,
  loadDevices,
  rememberDevice,
  takeBefore,
  thisDevice,
} from '../data/devices.js'
import { describeMerge, mergeData } from '../data/merge.js'
import { sameName } from '../data/names.js'
import { openCamera } from './camera.js'
import { CODE_MINUTES, createCode, placeForCode, placeForKey } from './code.js'
import { openCodeLink } from './codeLink.js'
import { exchange, SyncError } from './exchange.js'
import { answerQrLink, startQrLink } from './qrLink.js'
import { SignalError } from './signal.js'

const SLOW_MS = 20_000
// Time for the last message to arrive before the connection is closed.
const LINGER_MS = 800
// While the question about two names is open, closing the dialog on one device
// leaves time to answer it on the other.
const NAME_MS = 120_000

const CLOSED = { step: 'closed' }
let state = CLOSED
// The app around it: { getData(), merge(theirs), rename(name), replace(data) }
let app = null
// The current try. Closing or starting over ends it, and whatever it still does is ignored.
let attempt = null
// Closes the last connection right now, when it is still open for a last message.
let closeLast = () => {}
let closing = null
const listeners = new Set()

function setState(next) {
  state = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSync = () => useSyncExternalStore(subscribe, () => state)

export const canSync = () =>
  typeof RTCPeerConnection === 'function' && Boolean(globalThis.crypto?.subtle) && typeof WebSocket === 'function'

/** Called by the dialog, which lives as long as the app does. */
export function connectApp(next) {
  app = next
  loadDevices()
  return () => {
    closeSync()
    app = null
  }
}

// ---- One try ---------------------------------------------------------------

function begin() {
  end()
  // The same two devices meet at the same place again, so the old one must be gone.
  closing = closeLast()
  const controller = new AbortController()
  const mine = {
    signal: controller.signal,
    stream: null,
    qr: null,
    link: null,
    timers: [],
    nameOpen: false,
    /** Shows a step, unless the user has moved on. */
    show: (next) => attempt === mine && setState(next),
    stop() {
      controller.abort(new Error('closed'))
      mine.timers.forEach(clearTimeout)
      mine.stream?.getTracks().forEach((track) => track.stop())
      mine.wakeLock?.release().catch(() => {})
      const { link, qr, nameOpen } = mine
      let closed = null
      closeLast = () => (closed ??= Promise.resolve(link ? link.close() : qr?.close()))
      setTimeout(closeLast, !link ? 0 : nameOpen ? NAME_MS : LINGER_MS)
    },
  }
  attempt = mine
  // A phone that goes to sleep drops the connection.
  navigator.wakeLock?.request('screen').then(
    (lock) => (attempt === mine ? (mine.wakeLock = lock) : lock.release()),
    () => {},
  )
  return mine
}

function end() {
  const last = attempt
  attempt = null
  last?.stop()
}

/** Runs a try and turns anything that goes wrong into the last step. */
async function guard(work, again) {
  const mine = begin()
  try {
    await work(mine)
  } catch (error) {
    if (attempt !== mine) return
    const known = error instanceof SyncError || error instanceof SignalError
    if (!known) console.error('Just-Tracker could not sync', error)
    setState({ step: 'error', message: known ? error.message : 'Something went wrong. Try again.', again })
    end()
  }
}

/** Adds to the step on screen after a while, if it is still the same one. */
function after(mine, ms, step, change) {
  mine.timers.push(setTimeout(() => state.step === step && mine.show({ ...state, ...change }), ms))
}

async function run(mine, link) {
  mine.link = link
  mine.stream?.getTracks().forEach((track) => track.stop())
  mine.timers.forEach(clearTimeout)
  mine.show({ step: 'working', text: 'Connected. Saying hello…' })
  await loadDevices()

  const done = await exchange(link, {
    me: thisDevice(),
    getData: () => app.getData(),
    findDevice,
    confirm: (other, names) =>
      new Promise((answer) => {
        mine.show({ step: 'confirm', other, names, holds: summarize(app.getData()), answer })
      }),
    onWaiting: (other) => mine.show({ step: 'working', text: `Waiting for ${other.name} to agree…` }),
    onMixing: () => mine.show({ step: 'working', text: 'Mixing both devices…' }),
    async apply(theirs, other) {
      const before = app.getData()
      const result = describeMerge(before, mergeData(before, theirs))
      const isNew = changedAnything(result)
      const canUndo = isNew && (await keepBefore(before, other))
      if (attempt !== mine) throw new SyncError('Closed')
      app.merge(theirs)
      return { ...result, isNew, canUndo }
    },
  })
  if (!done) return attempt === mine && closeSync()
  const { other, secret, result, confirmed, names } = done
  await rememberDevice({ id: other.id, name: other.name, secret })
  mine.show({ step: 'done', other, result, confirmed, names: names && askForName(mine, done) })
  if (attempt === mine && !names) end()
}

/**
 * Two names for what may be one person. Either device can answer, and the
 * answer goes to the other one. Gives back what the last step shows:
 * { here, there, answer(name or null), outcome, name }, where `outcome` becomes
 * 'one' (the same name on both), 'here' (only this device could be changed) or 'kept'.
 */
function askForName(mine, { other, names: { here, there }, tellName, hearName }) {
  mine.nameOpen = true
  let answered = false
  let lost = false

  const settle = (name, outcome) => {
    if (name === null) keepNames(other.id, here, there)
    else app?.rename(name)
    mine.nameOpen = false
    if (attempt !== mine) return
    setState({ ...state, names: { ...state.names, name, outcome } })
  }

  hearName().then(
    (name) => {
      // Both answered in the same moment: the same one of them counts on both.
      if (answered && thisDevice().id < other.id) return
      answered = true
      settle(name, name === null ? 'kept' : 'one')
    },
    () => {
      lost = true
    },
  )

  return {
    here,
    there,
    async answer(name) {
      if (answered) return
      answered = true
      let told = false
      if (!lost) {
        told = await tellName(name).then(
          () => true,
          () => false,
        )
      }
      settle(name, name === null ? 'kept' : told || sameName(name, there) ? 'one' : 'here')
    },
  }
}

const changedAnything = ({ logs, goals, stories, reminders, profile }) =>
  logs > 0 ||
  profile ||
  [goals, stories, reminders].some(({ added, edited, deleted }) => added + edited + deleted > 0)

async function meet(mine, place) {
  await closing
  const link = await openCodeLink(await place, {
    signal: mine.signal,
    onTrouble: (trouble) => mine.show({ ...state, trouble }),
  })
  await run(mine, link)
}

// ---- What the user can do --------------------------------------------------

/** Opens the dialog, or for a remembered device starts right away. */
export function openSync(device) {
  if (device) return syncWith(device)
  end()
  setState({ step: 'choose' })
}

export function closeSync() {
  // The other device hears a clear "no", not a lost connection.
  if (state.step === 'confirm') state.answer(false)
  end()
  setState(CLOSED)
}

export const backToStart = () => openSync()

export const showCode = () =>
  guard(async (mine) => {
    const code = createCode()
    mine.show({ step: 'show-code', code })
    mine.timers.push(
      setTimeout(() => {
        if (attempt !== mine) return
        end()
        setState({ step: 'error', message: 'This code is too old now. Make a new one.', again: showCode })
      }, CODE_MINUTES * 60_000),
    )
    await meet(mine, placeForCode(code))
  }, showCode)

export function enterCode() {
  end()
  setState({ step: 'enter-code' })
}

export const submitCode = (code) =>
  guard(async (mine) => {
    mine.show({ step: 'searching', text: 'Looking for the other device…' })
    after(mine, SLOW_MS, 'searching', { trouble: 'slow' })
    await meet(mine, placeForCode(code))
  }, enterCode)

const syncWith = (device) =>
  guard(
    async (mine) => {
      mine.show({ step: 'searching', text: `Now press Sync on ${device.name} too.`, device })
      after(mine, SLOW_MS, 'searching', { trouble: 'slow' })
      await meet(mine, placeForKey(device.secret))
    },
    () => syncWith(device),
  )

export const chooseQr = () => {
  end()
  setState({ step: 'qr' })
}

/** This device shows the first QR code and then scans the second. */
export const startQr = () =>
  guard(async (mine) => {
    mine.show({ step: 'working', text: 'Opening the camera…' })
    // The camera comes first: a browser that may use it also tells the other
    // device the real address here, which a hotspot needs.
    mine.stream = await openCamera(mine.signal)
    const qr = await startQrLink()
    if (attempt !== mine) return qr.close()
    mine.qr = qr
    mine.show({
      step: 'qr-show',
      text: qr.text,
      first: true,
      next: () => mine.show({ step: 'qr-scan', first: true, stream: mine.stream, found }),
    })
    const found = async (text) => {
      try {
        await qr.accept(text)
      } catch (error) {
        const known = error instanceof SignalError
        mine.show({ ...state, problem: known ? error.message : 'That code did not work. Close this and start again.' })
        return false
      }
      mine.show({ step: 'searching', text: 'Connecting…' })
      after(mine, SLOW_MS, 'searching', { trouble: 'slow-qr' })
      return true
    }
    await run(mine, await qr.connected)
  }, chooseQr)

/** This device scans the first QR code and then shows the second. */
export const scanQr = () =>
  guard(async (mine) => {
    mine.show({ step: 'working', text: 'Opening the camera…' })
    mine.stream = await openCamera(mine.signal)
    const qr = await new Promise((resolve, reject) => {
      const found = async (text) => {
        try {
          resolve(await answerQrLink(text))
          return true
        } catch (error) {
          if (!(error instanceof SignalError)) reject(error)
          else mine.show({ ...state, problem: error.message })
          return false
        }
      }
      mine.show({ step: 'qr-scan', stream: mine.stream, found })
    })
    mine.qr = qr
    if (attempt !== mine) return qr.close()
    mine.show({ step: 'qr-show', text: qr.text })
    await run(mine, await qr.connected)
  }, chooseQr)

/** Puts the data back to how it was right before the last sync. */
export async function undoSync() {
  closeSync()
  // Nothing that the other device still says may change this one now.
  closeLast()
  const copy = await takeBefore()
  if (copy) app.replace(readBackup(toBackup(copy)).data)
  return Boolean(copy)
}
