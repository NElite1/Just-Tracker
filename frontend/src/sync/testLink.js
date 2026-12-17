// Two ends of a connection without a network, for tests. `change` may alter a
// message on its way, or lose it by giving back null.

export function createLinkPair(change = (message) => message) {
  const ends = [0, 1].map(() => ({ messages: [], listener: null, closeListeners: [] }))
  let open = true

  const cut = () => {
    if (!open) return
    open = false
    ends.forEach((end) => end.closeListeners.forEach((listener) => listener()))
  }
  const deliver = (to, message) => {
    if (to.listener) to.listener(message)
    else to.messages.push(message)
  }
  const links = ends.map((end, index) => ({
    async send(message) {
      if (!open) throw new Error('closed')
      const passed = change(structuredClone(message), index)
      await Promise.resolve()
      if (passed && open) deliver(ends[1 - index], passed)
    },
    onMessage(listener) {
      end.listener = listener
      end.messages.splice(0).forEach(listener)
    },
    onClose: (listener) => end.closeListeners.push(listener),
    close: cut,
  }))
  links.cut = cut
  return links
}
