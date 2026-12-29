import { afterEach, describe, expect, it, vi } from 'vitest'
import { lastSaved, markSaved, reminderDue, saveBackup } from './backupFile.js'
import { createGoal, emptyData } from './model.js'

const now = new Date(2026, 11, 16, 12)
const goal = createGoal({ aim: 'Read', period: 'day', number: 20, startsOn: '2026-12-01' })
const data = { ...emptyData(), goals: [goal] }
const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000).toISOString()

describe('reminderDue', () => {
  it('waits a week after the last save', () => {
    expect(reminderDue({ data, saved: daysAgo(6), now })).toBeNull()
    expect(reminderDue({ data, saved: daysAgo(7), now })).toEqual({ days: 7, never: false })
  })

  it('counts from the first goal when nothing was ever saved', () => {
    expect(reminderDue({ data, saved: null, now })).toEqual({ days: 15, never: true })
    const fresh = { ...data, goals: [{ ...goal, startsOn: '2026-12-14' }] }
    expect(reminderDue({ data: fresh, saved: null, now })).toBeNull()
  })

  it('stays quiet while snoozed, and with no goals', () => {
    expect(reminderDue({ data, saved: daysAgo(9), snoozed: daysAgo(-1), now })).toBeNull()
    expect(reminderDue({ data, saved: daysAgo(9), snoozed: daysAgo(1), now })).not.toBeNull()
    expect(reminderDue({ data: emptyData(), saved: null, now })).toBeNull()
  })
})

describe('saveBackup', () => {
  const touch = (coarse) =>
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: coarse && query === '(pointer: coarse)',
      addEventListener() {},
      removeEventListener() {},
    }))

  afterEach(() => {
    delete navigator.canShare
    delete navigator.share
  })

  it('downloads where files can’t be replaced, and remembers when', async () => {
    touch(false)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn(() => 'blob:file')
    URL.revokeObjectURL = vi.fn()

    expect(await saveBackup(data, '2026-12-16', { now })).toBe('saved')
    expect(click).toHaveBeenCalledOnce()
    expect(lastSaved()).toBe(now.toISOString())
  })

  it('opens the share sheet on a phone, and a closed sheet saves nothing', async () => {
    touch(true)
    navigator.canShare = () => true
    navigator.share = vi.fn().mockRejectedValueOnce(Object.assign(new Error('closed'), { name: 'AbortError' }))

    expect(await saveBackup(data, '2026-12-16', { now })).toBe('cancelled')
    expect(lastSaved()).toBeNull()

    navigator.share.mockResolvedValueOnce()
    expect(await saveBackup(data, '2026-12-16', { now })).toBe('saved')
    const [{ files }] = navigator.share.mock.calls[1]
    expect(files[0].name).toBe('just-tracker-2026-12-16.json')
    expect(JSON.parse(await files[0].text()).goals).toHaveLength(1)
    expect(lastSaved()).toBe(now.toISOString())
  })

  it('tells every listener when a file was saved', () => {
    const heard = vi.fn()
    window.addEventListener('just-tracker:file-saved', heard)
    markSaved(now)
    window.removeEventListener('just-tracker:file-saved', heard)
    expect(heard).toHaveBeenCalledOnce()
  })
})
