// What two browsers must tell each other to connect is a page of text, too
// much for a QR code that a webcam can read. Only five things in it differ
// from one connection to the next, so the QR code carries those, and the rest
// is written again on the other side.

const MARK = 'JT1'
const MAX_ADDRESSES = 4

export class SignalError extends Error {}

/** The short text for a QR code, from a finished local description. */
export function packSignal({ type, sdp }) {
  const find = (pattern) => sdp.match(pattern)?.[1]
  const fingerprint = find(/^a=fingerprint:sha-256 ([0-9A-F:]+)/im)
  const addresses = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)]
    .map(([, address, port]) => `${address}~${port}`)
    .filter((address) => !/^(127\.|::1~|fe80:)/i.test(address))
    // Plain IPv4 first: it is what a hotspot gives out.
    .sort((a, b) => a.includes(':') - b.includes(':'))
  if (!fingerprint || !addresses.length) {
    throw new SignalError('This device found no network. Connect both devices to the same Wi-Fi or hotspot.')
  }
  return [
    MARK,
    type === 'offer' ? 'O' : 'A',
    find(/^a=ice-ufrag:(\S+)/m),
    find(/^a=ice-pwd:(\S+)/m),
    btoa(String.fromCharCode(...fingerprint.split(':').map((byte) => parseInt(byte, 16)))),
    [...new Set(addresses)].slice(0, MAX_ADDRESSES).join(','),
  ].join('|')
}

/** The description back from that text. Every part is checked, as anyone can draw a QR code. */
export function unpackSignal(text, expected) {
  const [mark, kind, ufrag, password, fingerprint, addresses, ...more] = String(text).split('|')
  const sound =
    mark === MARK &&
    !more.length &&
    /^[OA]$/.test(kind) &&
    /^[A-Za-z0-9+/]{4,256}$/.test(ufrag) &&
    /^[A-Za-z0-9+/]{22,256}$/.test(password) &&
    /^[A-Za-z0-9+/]{43}=$/.test(fingerprint) &&
    /^[A-Za-z0-9.:-]+~\d{1,5}(,[A-Za-z0-9.:-]+~\d{1,5})*$/.test(addresses)
  if (!sound) throw new SignalError('This is not a Just-Tracker sync code.')
  const type = kind === 'O' ? 'offer' : 'answer'
  if (type !== expected) {
    throw new SignalError(
      expected === 'offer'
        ? 'That is the second code. Start with “Show the first QR code” on the other device.'
        : 'That is the first code. Scan the one on the device that scanned yours.',
    )
  }

  const hex = Array.from(atob(fingerprint), (byte) => byte.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase())
  const lines = [
    'v=0',
    'o=- 1 1 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${ufrag}`,
    `a=ice-pwd:${password}`,
    `a=fingerprint:sha-256 ${hex.join(':')}`,
    `a=setup:${type === 'offer' ? 'actpass' : 'active'}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
    ...addresses.split(',').map((item, index) => {
      const [address, port] = item.split('~')
      return `a=candidate:${index + 1} 1 udp ${2122260223 - index * 256} ${address} ${port} typ host`
    }),
    'a=end-of-candidates',
  ]
  return { type, sdp: `${lines.join('\r\n')}\r\n` }
}
