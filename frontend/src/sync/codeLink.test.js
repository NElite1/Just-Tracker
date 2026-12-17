import { expect, it, vi } from 'vitest'
import { joinRoom } from 'trystero'
import { openCodeLink } from './codeLink.js'

vi.mock('trystero', () => ({ joinRoom: vi.fn() }))

function fakeRoom() {
  const on = {}
  const room = {
    makeAction: () => ({ send: vi.fn(), onMessage: vi.fn() }),
    onError: (listener) => (on.error = listener),
    onPeerJoin: (listener) => (on.join = listener),
    onPeerLeave: (listener) => (on.leave = listener),
    leave: vi.fn(async () => {}),
  }
  joinRoom.mockReturnValue(room)
  return { room, on }
}
const place = { room: 'r', password: 'p' }

it('asks no server for a way around the local network', () => {
  fakeRoom()
  openCodeLink(place, {})
  const [options, name] = joinRoom.mock.calls[0]
  expect(options).toMatchObject({ password: 'p', rtcConfig: { iceServers: [] }, maxUsers: 2 })
  expect(options.turnConfig).toBeUndefined()
  expect(name).toBe('r')
})

it('leaves when the search is stopped, but not once the devices are connected', async () => {
  const searching = new AbortController()
  const first = fakeRoom()
  const search = openCodeLink(place, { signal: searching.signal })
  searching.abort(new Error('closed'))
  await expect(search).rejects.toThrow('closed')
  expect(first.room.leave).toHaveBeenCalledOnce()

  const connected = new AbortController()
  const { room, on } = fakeRoom()
  const opening = openCodeLink(place, { signal: connected.signal })
  on.join({ peerId: 'x' })
  const link = await opening
  connected.abort(new Error('closed'))
  expect(room.leave).not.toHaveBeenCalled()
  await link.close()
  await link.close()
  expect(room.leave).toHaveBeenCalledOnce()
})

it('reports trouble, and the other device leaving', async () => {
  const { on } = fakeRoom()
  const onTrouble = vi.fn()
  const opening = openCodeLink(place, { onTrouble })
  on.error({ code: 'relay-failed' })
  on.error({ code: 'peer-connect-failed' })
  expect(onTrouble.mock.calls).toEqual([['relays'], ['blocked']])
  on.join({ peerId: 'x' })
  const closed = vi.fn()
  const link = await opening
  link.onClose(closed)
  on.leave({ peerId: 'stranger' })
  expect(closed).not.toHaveBeenCalled()
  on.leave({ peerId: 'x' })
  expect(closed).toHaveBeenCalledOnce()
})
