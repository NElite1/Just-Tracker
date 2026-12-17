// Where the data lives. This file is the only one that knows: to move to the
// Python backend or a native app, give StoreProvider another object with the
// same load / save / isBehind / onChange.

import { createStore, entries, get, setMany } from 'idb-keyval'
import { createId, emptyData, upgrade, VERSION } from './model.js'

const NAME = 'just-tracker'

/** Saves to this browser's IndexedDB, one record per part of the document. */
export function createBrowserStorage() {
  const store = createStore(NAME, 'data')
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NAME)
  let saved = {}
  // A new random id with every save, from any window or the service worker.
  // It is not part of the data.
  let revision

  return {
    async load() {
      const { revision: current, ...found } = Object.fromEntries(await entries(store))
      if (found.version > VERSION) throw new Error('Saved by a newer version of Just-Tracker')
      revision = current
      // What is really stored, parts that were never saved as empty. The first
      // save then writes what `upgrade` changed, together with the new version.
      const { version } = found
      saved = { ...emptyData(), ...found, version }
      return version < VERSION ? upgrade(saved) : { ...saved, version: VERSION }
    },

    /** Writes only the parts that changed, so a tap on "+" does not rewrite every photo. */
    async save(data) {
      const changed = Object.keys(data).filter((part) => data[part] !== saved[part])
      if (!changed.length) return
      const before = { saved, revision }
      saved = data
      revision = createId()
      try {
        await setMany([...changed.map((part) => [part, data[part]]), ['revision', revision]], store)
      } catch (error) {
        ;({ saved, revision } = before)
        throw error
      }
      channel?.postMessage('saved')
    },

    /** Whether someone else has saved since the last load or save here. */
    isBehind: async () => (await get('revision', store)) !== revision,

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
    isBehind: async () => false,
    onChange: () => () => {},
    peek: () => data,
  }
}
