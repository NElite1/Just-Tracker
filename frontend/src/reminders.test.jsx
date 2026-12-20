// Reminders as a user meets them: the pages, the form, and notifications in the
// installed app. The browser's own part is replaced by a stand-in.

import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clear, createStore } from 'idb-keyval'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGoal, createReminder, emptyData } from './data/model.js'
import { createBrowserStorage, createMemoryStorage } from './data/storage.js'
import { StoreProvider } from './data/StoreProvider.jsx'
import { createRegistration } from './reminders/testRegistration.js'
import { routes } from './routes.jsx'

// A Wednesday, at noon. Only the calendar is fixed, timers run as usual.
const today = '2026-06-10'
const goal = (id, aim, fields) => ({
  ...createGoal({ aim, period: 'day', number: 1, startsOn: '2026-06-01', ...fields }),
  id,
})
const starts = (start, end = null, weekdays = null) => ({ start, end, weekdays })
const water = goal('water', 'Drink water', { number: 8, unit: 'glasses' })
const work = goal('work', 'Be at work', { times: [starts('10:00')] })
const gym = goal('gym', 'Gym', { period: 'week', number: 3 })

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 10, 12) })
  localStorage.setItem('just-tracker-welcome-done', 'true')
  await clear(createStore('just-tracker-reminders', 'device'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  delete navigator.standalone
  delete navigator.serviceWorker
})

async function start(data = {}, hash = '#/', storage = createMemoryStorage({ ...emptyData(), ...data })) {
  window.location.hash = hash
  const view = render(
    <StoreProvider storage={storage}>
      <RouterProvider router={createHashRouter(routes)} />
    </StoreProvider>,
  )
  await screen.findByRole('navigation', { name: 'Sections' })
  return { user: userEvent.setup(), storage, ...view }
}

/** The installed app in a browser that can notify. `answer`: what the user says when asked. */
function installed({ permission = 'default', answer = 'granted' } = {}) {
  const registration = createRegistration()
  const serviceWorker = new EventTarget()
  Object.assign(serviceWorker, { controller: {}, ready: Promise.resolve(registration) })
  Object.defineProperty(navigator, 'serviceWorker', { value: serviceWorker, configurable: true })
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })
  const Notification = { permission, requestPermission: async () => (Notification.permission = answer) }
  vi.stubGlobal('Notification', Notification)
  return { registration, serviceWorker }
}

const part = (name) => within(screen.getByRole('region', { name }))
const setTime = async (user, field, time) => {
  await user.clear(field)
  await user.type(field, time)
}

describe('a goal with a time', () => {
  it('is planned in the form, shown on Overview and in the plan, and can be taken off', async () => {
    const { user, storage } = await start({}, '#/plan')
    await user.type(await screen.findByLabelText('Aim'), 'Be at work')
    await setTime(user, screen.getByLabelText(/Start at/), '10:00')
    expect(screen.getByText(/Turn on notifications in/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(storage.peek().goals[0]).toMatchObject({ aim: 'Be at work', times: [starts('10:00')] })
    expect(screen.getByLabelText(/Start at/)).toHaveValue('')
    expect(screen.getByText('once a day, at 10:00')).toBeVisible()

    await user.click(screen.getByRole('link', { name: 'Overview' }))
    const row = (await screen.findByRole('link', { name: 'Be at work' })).closest('li')
    expect(row).toHaveTextContent('10:00')

    await user.click(within(row).getByRole('link', { name: 'Be at work' }))
    await user.click(await screen.findByRole('button', { name: 'No time' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(storage.peek().goals[0].times).toEqual([])
  })

  it('can change its time after progress was logged, and only a daily goal has one', async () => {
    const { user, storage } = await start({ goals: [work], log: { [today]: { work: 1 } } }, '#/plan/work')
    expect(await screen.findByRole('radio', { name: 'Week' })).toBeDisabled()
    await setTime(user, screen.getByLabelText(/Start at/), '09:30')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(storage.peek().goals[0]).toMatchObject({ times: [starts('09:30')], numbers: work.numbers })

    await user.click(await screen.findByRole('radio', { name: 'Month' }))
    expect(screen.queryByLabelText(/Start at/)).not.toBeInTheDocument()
  })
})

describe('the Reminders page', () => {
  it('opens from the bell, and in a browser tab only points to the installed app', async () => {
    const { user, storage } = await start({ goals: [water, work] })
    await user.click(screen.getByRole('link', { name: 'Reminders' }))
    expect(await screen.findByRole('heading', { name: 'Reminders', level: 1 })).toBeVisible()
    expect(part('This device').getByText(/work in the installed app, not in a browser tab/)).toBeVisible()
    expect(part('This device').queryByRole('switch')).not.toBeInTheDocument()
    expect(part('Goals with a time').getByRole('link', { name: 'Be at work' })).toBeVisible()

    // The times go with the data, so they can be set anywhere.
    expect(screen.getByLabelText('Time of the evening check')).toHaveValue('21:00')
    await user.click(screen.getByRole('switch', { name: 'Evening check' }))
    await user.click(screen.getByRole('switch', { name: 'Morning plan' }))
    await setTime(user, screen.getByLabelText('Time of the morning plan'), '07:15')
    expect(storage.peek().settings).toMatchObject({ evening: null, morning: '07:15', week: null })
  })

  it('lists every time of a goal with its days', async () => {
    const run = goal('run', 'Run', { times: [starts('18:00', '19:00'), starts('09:00', null, [0, 6])] })
    const exam = goal('exam', 'Exam', { times: [starts('08:00', '10:00')], repeats: false, startsOn: '2026-06-12' })
    await start({ goals: [run, work, exam, water] }, '#/reminders')
    const list = await screen.findByRole('region', { name: 'Goals with a time' })
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '08:00ExamOn 12 June 2026, until 10:00',
      '09:00RunEvery weekend',
      '10:00Be at workEvery day',
      '18:00RunEvery weekday, until 19:00',
    ])
  })

  it('lists what rings today in order of time, and says which comes next', async () => {
    const walk = goal('walk', 'Walk', { times: [starts('18:30')] })
    await start({ goals: [walk, work] }, '#/reminders')
    const day = await screen.findByRole('region', { name: 'Today' })
    const items = within(day).getAllByRole('listitem').map((item) => item.textContent)
    expect(items).toEqual(['10:00Be at work', '18:30WalkNext', '21:00Evening check'])
  })

  it('adds, changes and deletes the user’s own reminders', async () => {
    const { user, storage } = await start({}, '#/reminders')
    await user.click(await screen.findByRole('button', { name: 'Add a reminder' }))
    await user.click(screen.getByRole('button', { name: 'Add reminder' }))
    expect(screen.getByLabelText('Remind me to')).toHaveAccessibleDescription('Write what to remind you of.')
    await user.type(screen.getByLabelText('Remind me to'), 'Start workout')
    await user.click(screen.getByRole('button', { name: 'Add reminder' }))
    expect(screen.getByLabelText('At')).toHaveAccessibleDescription('Pick a time.')
    await setTime(user, screen.getByLabelText('At'), '23:00')
    await user.click(screen.getByRole('radio', { name: 'Some days' }))
    await user.click(screen.getByRole('button', { name: 'Add reminder' }))
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toHaveAccessibleDescription('Pick at least one day.')
    await user.click(screen.getByRole('checkbox', { name: 'Monday' }))
    await user.click(screen.getByRole('checkbox', { name: 'Friday' }))
    await user.click(screen.getByRole('button', { name: 'Add reminder' }))
    expect(storage.peek().reminders).toMatchObject([{ text: 'Start workout', at: '23:00', weekdays: [1, 5] }])
    expect(part('My own reminders').getByText('Every Mon and Fri')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Change Start workout' }))
    await setTime(user, screen.getByLabelText('At'), '22:30')
    await user.click(screen.getByRole('radio', { name: 'Every day' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    const [{ id }] = storage.peek().reminders
    expect(storage.peek().reminders).toEqual([{ id, text: 'Start workout', at: '22:30', weekdays: null }])

    await user.click(screen.getByRole('button', { name: 'Change Start workout' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(storage.peek().reminders).toEqual([])
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(storage.peek().reminders).toMatchObject([{ text: 'Start workout', at: '22:30' }])
    // A synced device remembers the old id as deleted, so it needs a new one.
    expect(storage.peek().reminders[0].id).not.toBe(id)
  })

  it('turns on after permission, sends a test, keeps the list, and turns off again', async () => {
    const { registration } = installed()
    const { user } = await start({ goals: [water, work] }, '#/reminders')
    const device = () => part('This device')
    await user.click(await device().findByRole('switch', { name: 'Notify on this device' }))
    expect(await device().findByRole('switch', { name: /Keep today’s goals/ })).not.toBeChecked()
    await user.click(device().getByRole('button', { name: 'Send a test' }))
    await waitFor(() => expect(registration.heard()).toEqual(['Reminders work on this device']))

    // 10:00 was over before the device was turned on, so it does not ring now.
    expect(registration.tags()).toEqual(['test'])
    await user.click(device().getByRole('switch', { name: /Keep today’s goals/ }))
    await waitFor(() => expect(registration.see('today')?.[0]).toBe('2 goals for today'), { timeout: 2000 })

    await user.click(device().getByRole('switch', { name: 'Notify on this device' }))
    await waitFor(() => expect(registration.tags()).toEqual([]))
  })

  it('shows as off once the permission was taken away outside the app', async () => {
    installed({ permission: 'granted' })
    const { user } = await start({}, '#/reminders')
    const toggle = await part('This device').findByRole('switch', { name: 'Notify on this device' })
    await user.click(toggle)
    await waitFor(() => expect(toggle).toBeChecked())
    Notification.permission = 'default'
    act(() => window.dispatchEvent(new Event('focus')))
    expect(toggle).not.toBeChecked()
  })

  it('says so when notifications are not allowed', async () => {
    installed({ answer: 'denied' })
    const { user } = await start({}, '#/reminders')
    await user.click(await part('This device').findByRole('switch', { name: 'Notify on this device' }))
    expect(await part('This device').findByText(/Notifications from Just-Tracker are blocked/)).toBeVisible()
  })
})

describe('while the installed app is open', () => {
  const startOn = async (data, hash, storage) => {
    const parts = installed({ permission: 'granted' })
    const { changeDevice } = await import('./reminders/device.js')
    await changeDevice({ on: true, keepToday: true })
    return { ...parts, ...(await start(data, hash, storage)) }
  }

  it('rings what is due and follows every change', async () => {
    const { registration, user } = await startOn({
      goals: [water],
      reminders: [createReminder({ id: 'r', text: 'Lunch', at: '12:00' })],
    })
    await waitFor(() => expect(registration.heard()).toEqual(['Lunch']))
    await waitFor(() => expect(registration.see('today')?.[1]).toBe('▸ Drink water 0/8'))
    await user.click(screen.getByRole('button', { name: 'Add 1' }))
    await waitFor(() => expect(registration.see('today')?.[1]).toBe('▸ Drink water 1/8'), { timeout: 2000 })
    expect(registration.heard()).toEqual([])
  })

  it('goes where a pressed notification leads, without loading again', async () => {
    const { registration, serviceWorker, user, storage } = await startOn({ goals: [water, work, gym] })
    // There has to be a notification before one can be pressed.
    await waitFor(() => expect(registration.see('today')).toBeTruthy())
    act(() => serviceWorker.dispatchEvent(new MessageEvent('message', { data: { open: '#/check' } })))
    expect(await screen.findByRole('heading', { name: 'Check your goals' })).toBeVisible()
    const order = part('Today')
      .getAllByRole('link')
      .map((link) => link.textContent)
      .filter((text) => text !== 'Plan')
    expect(order).toEqual(['Be at work', 'Drink water'])
    expect(part('This week').getByRole('link', { name: 'Gym' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Mark done: Be at work' }))
    expect(storage.peek().log).toEqual({ [today]: { work: 1 } })
  })

  it('reads the data again when a button logged something while the app was paused', async () => {
    const storage = createBrowserStorage()
    await storage.load()
    await storage.save({ ...emptyData(), goals: [water] })
    // Paused: it does not hear that someone else has saved.
    const { user } = await startOn({}, '#/', { ...storage, onChange: () => () => {} })
    const closed = createBrowserStorage()
    await closed.save({ ...(await closed.load()), log: { [today]: { water: 3 } } })
    expect(screen.getByRole('textbox')).toHaveValue('0')

    act(() => document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue('3'))
    await user.click(screen.getByRole('button', { name: 'Add 1' }))
    await waitFor(async () => expect((await closed.load()).log).toEqual({ [today]: { water: 4 } }))
  })
})
