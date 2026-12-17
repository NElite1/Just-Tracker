// Connects two devices that know the same code or key. Public relays pass on
// an encrypted hello, then the devices talk directly.

import { joinRoom } from 'trystero'

const APP = 'nelite1.github.io/Just-Tracker'

/**
 * A link is the same for a code and for QR codes:
 * { send(message), onMessage(callback), onClose(callback), close() }.
 * Resolves once the other device is there. `onTrouble` hears 'relays' when
 * none could be reached, and 'blocked' when the devices found each other but
 * the network keeps them apart.
 */
export function openCodeLink({ room: name, password }, { signal, onTrouble = () => {} }) {
  return new Promise((resolve, reject) => {
    const room = joinRoom(
      {
        appId: APP,
        password,
        // No STUN and no TURN servers: the data can only take a way inside the
        // network both devices are on.
        rtcConfig: { iceServers: [] },
        identity: 'none',
        maxUsers: 2,
        relayConfig: { warnOnRelayFailure: false },
      },
      name,
    )
    const channel = room.makeAction('sync')
    let other = null
    let closed = false
    const closeListeners = []
    const close = async () => {
      if (closed) return
      closed = true
      await room.leave()
    }

    // Stops only the search. Once connected, whoever has the link closes it, so
    // that a last message still gets out.
    signal?.addEventListener('abort', () => {
      if (other) return
      close()
      reject(signal.reason)
    })
    room.onError(({ code }) => {
      if (code === 'relay-failed') onTrouble('relays')
      if (code === 'peer-connect-failed') onTrouble('blocked')
    })
    room.onPeerLeave(({ peerId }) => {
      if (peerId === other && !closed) closeListeners.forEach((listener) => listener())
    })
    room.onPeerJoin(
      ({ peerId }) => {
        if (other || closed) return
        other = peerId
        resolve({
          send: (message) => channel.send(message, { target: peerId }),
          onMessage: (callback) => channel.onMessage((message, from) => from.peerId === peerId && callback(message)),
          onClose: (callback) => closeListeners.push(callback),
          close,
        })
      },
      { replay: true },
    )
  })
}
