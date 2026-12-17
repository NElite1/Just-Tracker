// Connects two devices that show each other QR codes. Nothing leaves the
// Wi-Fi or hotspot, so this also works without internet.

import { packSignal, unpackSignal } from './signal.js'

const CHUNK = 16_000
const BUFFER = 1_000_000
const MAX_MESSAGE = 256 * 1024 * 1024
const GATHER_MS = 4000

function createPeer() {
  const peer = new RTCPeerConnection({ iceServers: [] })
  // Agreed ahead of time, so neither device has to announce it.
  const channel = peer.createDataChannel('sync', { negotiated: true, id: 0 })
  channel.binaryType = 'arraybuffer'
  channel.bufferedAmountLowThreshold = BUFFER / 2
  return { peer, channel }
}

/** Waits until this device has listed its own addresses, as a QR code can't be added to later. */
function gathered(peer) {
  if (peer.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, GATHER_MS)
    peer.addEventListener('icegatheringstatechange', () => {
      if (peer.iceGatheringState !== 'complete') return
      clearTimeout(timer)
      resolve()
    })
  })
}

/** The first device: `text` goes into its QR code, `accept` takes what it scans back. */
export async function startQrLink() {
  const { peer, channel } = createPeer()
  await peer.setLocalDescription()
  await gathered(peer)
  return {
    text: packSignal(peer.localDescription),
    accept: (text) => peer.setRemoteDescription(unpackSignal(text, 'answer')),
    connected: opened(peer, channel),
    close: () => peer.close(),
  }
}

/** The second device: scanned the first code, and shows `text` as the answer. */
export async function answerQrLink(scanned) {
  const offer = unpackSignal(scanned, 'offer')
  const { peer, channel } = createPeer()
  await peer.setRemoteDescription(offer)
  await peer.setLocalDescription()
  await gathered(peer)
  return {
    text: packSignal(peer.localDescription),
    connected: opened(peer, channel),
    close: () => peer.close(),
  }
}

/** Resolves with the link (see codeLink.js) once the devices are connected. */
function opened(peer, channel) {
  const messages = []
  let listener = null
  const closeListeners = []
  let closed = false
  let parts = []
  let expected = null
  let received = 0

  const lost = () => {
    if (closed) return
    closed = true
    closeListeners.forEach((callback) => callback())
  }
  channel.addEventListener('close', lost)
  peer.addEventListener('connectionstatechange', () => peer.connectionState === 'failed' && lost())

  channel.addEventListener('message', ({ data }) => {
    if (typeof data === 'string') {
      expected = Number(data)
      parts = []
      received = 0
      if (!(expected > 0 && expected <= MAX_MESSAGE)) peer.close()
      return
    }
    parts.push(data)
    received += data.byteLength
    if (received < expected) return
    const whole = new Blob(parts)
    parts = []
    // Kept in order: reading a Blob takes a moment, a short message less than a long one.
    reading = reading.then(async () => {
      const message = JSON.parse(await whole.text())
      if (listener) listener(message)
      else messages.push(message)
    }, lost)
  })
  let reading = Promise.resolve()

  const link = {
    async send(message) {
      const bytes = new TextEncoder().encode(JSON.stringify(message))
      channel.send(String(bytes.length))
      for (let start = 0; start < bytes.length; start += CHUNK) {
        if (channel.bufferedAmount > BUFFER) {
          await new Promise((resolve) => channel.addEventListener('bufferedamountlow', resolve, { once: true }))
        }
        channel.send(bytes.subarray(start, start + CHUNK))
      }
    },
    onMessage(callback) {
      listener = callback
      messages.splice(0).forEach(callback)
    },
    onClose: (callback) => closeListeners.push(callback),
    close() {
      closed = true
      peer.close()
    },
  }

  return new Promise((resolve) => {
    if (channel.readyState === 'open') resolve(link)
    else channel.addEventListener('open', () => resolve(link), { once: true })
  })
}
