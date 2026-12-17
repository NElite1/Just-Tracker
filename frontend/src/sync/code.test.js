import { encode } from 'uqr'
import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import { cleanCode, createCode, isCode, placeForCode, placeForKey, showCode } from './code.js'
import { packSignal, unpackSignal } from './signal.js'

describe('codes', () => {
  it('are easy to read and always sound', () => {
    const codes = Array.from({ length: 300 }, createCode)
    expect(codes.every(isCode)).toBe(true)
    expect(codes.join('')).not.toMatch(/[01ILO]/)
    expect(new Set(codes).size).toBe(300)
    expect(showCode('K7QF3M9X')).toBe('K7QF-3M9X')
    expect(showCode('K7Q')).toBe('K7Q')
  })

  it('accept only letters and numbers, however they are typed', () => {
    expect(cleanCode(' k7qf-3m9x!extra')).toBe('K7QF3M9X')
    expect(cleanCode('КМХ7 жщ')).toBe('KMX7')
    expect(cleanCode('🙂._/é')).toBe('')
    expect(isCode('K7QF3M9')).toBe(false)
    expect(isCode('O7QF3M9X')).toBe(false)
  })

  it('lead both devices to the same place, and each code to its own', async () => {
    const place = await placeForCode('K7QF3M9X')
    expect(place).toEqual(await placeForCode('K7QF3M9X'))
    expect(place.room).not.toBe((await placeForCode('K7QF3M9Y')).room)
    expect(place.room + place.password).not.toContain('K7QF3M9X')
    expect((await placeForKey('a')).room).not.toBe((await placeForKey('b')).room)
  })
})

const description = (type, candidates) => ({
  type,
  sdp: [
    'v=0',
    'a=ice-ufrag:Ab+/',
    'a=ice-pwd:tiC7yC8o87+wkBWvH/cS8Ybs',
    `a=fingerprint:sha-256 ${Array.from({ length: 32 }, (_, index) => (index * 7).toString(16).padStart(2, '0').toUpperCase()).join(':')}`,
    ...candidates.map((candidate) => `a=candidate:${candidate}`),
    '',
  ].join('\r\n'),
})
const offer = description('offer', [
  '1 1 udp 2122260223 2a05:45c2::7dad 56185 typ host generation 0',
  '2 1 udp 2122260222 192.168.43.1 37296 typ host generation 0',
  '3 1 tcp 1518280447 192.168.43.1 9 typ host tcptype active',
  '4 1 udp 2122260221 127.0.0.1 4000 typ host',
  '5 1 udp 1686052607 203.0.113.9 4001 typ srflx raddr 0.0.0.0 rport 0',
])

/** Draws the text the way the dialog does and reads it the way the camera does. */
function throughQr(text) {
  const { data, size } = encode(text, { ecc: 'L', border: 4 })
  const scale = 4
  const width = size * scale
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255)
  for (let y = 0; y < width; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[Math.floor(y / scale)][Math.floor(x / scale)]) pixels.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3)
    }
  }
  return jsQR(pixels, width, width).data
}

describe('the QR handshake', () => {
  it('survives being drawn and scanned', () => {
    const text = packSignal(offer)
    expect(text.length).toBeLessThan(200)
    const back = unpackSignal(throughQr(text), 'offer')
    const value = (sdp, name) => sdp.match(new RegExp(`a=${name}:(.+)\r\n`))[1]
    for (const name of ['ice-ufrag', 'ice-pwd', 'fingerprint']) {
      expect(value(back.sdp, name)).toBe(value(offer.sdp, name))
    }
    expect(packSignal({ type: 'offer', sdp: back.sdp })).toBe(text)
  })

  it('offers only addresses inside the network, IPv4 first', () => {
    expect(packSignal(offer).split('|').at(-1)).toBe('192.168.43.1~37296,2a05:45c2::7dad~56185')
    expect(() => packSignal(description('offer', []))).toThrow(/same Wi-Fi/)
  })

  it('refuses other QR codes and the wrong one of the two', () => {
    const text = packSignal(offer)
    expect(() => unpackSignal('https://example.com', 'offer')).toThrow(/not a Just-Tracker/)
    expect(() => unpackSignal(`${text}\r\na=x`, 'offer')).toThrow(/not a Just-Tracker/)
    expect(() => unpackSignal(text, 'answer')).toThrow(/first code/)
    expect(() => unpackSignal(text.replace('|O|', '|A|'), 'offer')).toThrow(/second code/)
  })
})
