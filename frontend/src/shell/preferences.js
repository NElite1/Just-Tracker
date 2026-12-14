// Small choices that belong to this device and not to the user's data: theme
// and sidebars. Reading or writing can fail in private windows; the app then
// simply starts with the defaults.

const PREFIX = 'just-tracker-'

export function readPreference(name, fallback) {
  try {
    const text = localStorage.getItem(PREFIX + name)
    return text === null ? fallback : JSON.parse(text)
  } catch {
    return fallback
  }
}

export function writePreference(name, value) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value))
  } catch {
    // Not remembered this time. Nothing else depends on it.
  }
}
