// Only for tests: stands in for the browser's part that shows notifications.

export function createRegistration() {
  const shown = new Map()
  const rang = []
  return {
    async showNotification(title, { tag, body = '', actions = [], data, silent }) {
      shown.set(tag, { title, tag, body, actions, data, close: () => shown.delete(tag) })
      if (!silent) rang.push(title)
    },
    getNotifications: async ({ tag } = {}) => [...shown.values()].filter((item) => !tag || item.tag === tag),
    /** What shows now under a tag: [title, body, the buttons]. */
    see: (tag) => {
      const item = shown.get(tag)
      return item && [item.title, item.body, item.actions.map(({ title }) => title)]
    },
    get: (tag) => shown.get(tag),
    swipe: (tag) => shown.delete(tag),
    tags: () => [...shown.keys()].sort(),
    /** The titles that made a sound since the last time this was asked. */
    heard: () => rang.splice(0),
  }
}
