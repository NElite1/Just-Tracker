// Where the data lives. This file is the only one that knows: to move to the
// Python backend or a native app, give StoreProvider another object with the
// same load / save / onChange.

import { createStore, entries, setMany } from 'idb-keyval'
import { emptyData, VERSION } from './model.js'

const NAME = 'just-tracker'

/** Saves to this browser's IndexedDB, one record per part of the document. */
export function createBrowserStorage() {
  const store = createStore(NAME, 'data')
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NAME)
  let saved = {}

  return {
    async load() {
      const found = Object.fromEntries(await entries(store))
      if (found.version > VERSION) throw new Error('Saved by a newer version of Just-Tracker')
      // What an older version saved is read as this one: parts it didn't have start empty.
      const data = { ...emptyData(), ...found, version: VERSION }
      // The version that is really stored, so the first save writes a newer one.
      saved = { ...data, version: found.version }
      return data
    },

    /** Writes only the parts that changed, so a tap on "+" does not rewrite every photo. */
    async save(data) {
      const changed = Object.keys(data).filter((part) => data[part] !== saved[part])
      if (!changed.length) return
      const before = saved
      saved = data
      try {
        await setMany(
          changed.map((part) => [part, data[part]]),
          store,
        )
      } catch (error) {
        saved = before
        throw error
      }
      channel?.postMessage('saved')
    },

    /** Calls back when another open tab has saved. */
    onChange(callback) {
      if (!channel) return () => {}
      channel.addEventListener('message', callback)
      return () => channel.removeEventListener('message', callback)
    },
  }
}

/** Holds data for as long as the page is open and writes nothing. Used by the demo and by tests. */
export function createMemoryStorage(initial = emptyData()) {
  let data = initial
  return {
    load: async () => data,
    save: async (next) => {
      data = next
    },
    onChange: () => () => {},
    peek: () => data,
  }
}
