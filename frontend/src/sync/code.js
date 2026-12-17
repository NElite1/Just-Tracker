// The short code that lets two devices find each other. It is easy to type, so
// it is stretched (PBKDF2) before use: whoever sees the public relays can't
// work through all codes in the few minutes one is good for.

// No 0 or O, no 1, I or L: they look alike.
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const CODE_LENGTH = 8
export const CODE_MINUTES = 5

// Cyrillic letters that look the same as Latin ones, for a keyboard left in Russian.
const LOOKALIKES = { А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', Р: 'P', Т: 'T', Х: 'X', У: 'Y' }

export function createCode() {
  let code = ''
  while (code.length < CODE_LENGTH) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1))
    // 248 is 8 × 31. Skipping what is above it keeps every letter equally likely.
    if (byte < 248) code += LETTERS[byte % LETTERS.length]
  }
  return code
}

/** Only letters and numbers, in capitals, and no more than a code has. */
export const cleanCode = (text) =>
  text
    .toUpperCase()
    .replace(/[А-Я]/g, (letter) => LOOKALIKES[letter] ?? '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH)

/** "K7QF3M9X" as "K7QF-3M9X". */
export const showCode = (code) => (code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code)

/** True when every character is one that codes really use. */
export const isCode = (code) => code.length === CODE_LENGTH && [...code].every((letter) => LETTERS.includes(letter))

const toHex = (bytes) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

/** The meeting place and its password, the same on both devices for the same code. */
export async function placeForCode(code) {
  const text = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', text.encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('just-tracker sync code'), iterations: 600_000 },
    key,
    512,
  )
  return split(bits)
}

/** The same for two devices that already share a long random key. */
export async function placeForKey(secret) {
  return split(await crypto.subtle.digest('SHA-512', new TextEncoder().encode(`just-tracker sync key ${secret}`)))
}

function split(bits) {
  const hex = toHex(new Uint8Array(bits))
  return { room: hex.slice(0, 64), password: hex.slice(64) }
}

/** 256 random bits for two devices to remember each other by. */
export const createSecret = () => toHex(crypto.getRandomValues(new Uint8Array(32)))
