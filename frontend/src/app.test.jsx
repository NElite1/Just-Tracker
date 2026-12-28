// The app as a user meets it: real routes and screens, data kept in memory.

import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toBackup } from './data/backup.js'
import { forgetEverything, loadDevices, rememberDevice } from './data/devices.js'
import { describeMerge, mergeData } from './data/merge.js'
import { createGoal, emptyData } from './data/model.js'
import { createMemoryStorage } from './data/storage.js'
import { StoreProvider } from './data/StoreProvider.jsx'
import { addDays } from './lib/dates.js'
import { routes } from './routes.jsx'
import { drawYear } from './sections/overview/yearPicture.js'
import { markUpdateReady, resetUpdate } from './shell/update.js'
import { openCodeLink } from './sync/codeLink.js'
import { exchange } from './sync/exchange.js'
import { closeSync } from './sync/session.js'
import { createLinkPair } from './sync/testLink.js'

// The network is the one thing replaced here: a second device answers at once.
vi.mock('./sync/codeLink.js', () => ({ openCodeLink: vi.fn() }))

// jsdom has no canvas, so only the drawing itself is replaced.
vi.mock('./sections/overview/yearPicture.js', () => ({ drawYear: vi.fn() }))

// A Wednesday in the middle of a year. Only the calendar is fixed, timers run as usual.
const today = '2026-06-10'
const yesterday = addDays(today, -1)
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 10, 12) }))
afterEach(() => vi.useRealTimers())

const water = {
  ...createGoal({ aim: 'Drink water', period: 'day', number: 8, unit: 'glasses', startsOn: addDays(today, -7) }),
  id: 'water',
}
const sugar = {
  ...createGoal({ aim: 'No sugar', period: 'day', number: 1, startsOn: addDays(today, -7) }),
  id: 'sugar',
}
const trip = {
  ...createGoal({ aim: 'Visit grandmother', period: 'year', number: 2, startsOn: '2026-01-01' }),
  id: 'trip',
}

// Welcome is skipped as if met before, unless a test is about it.
async function start(data = {}, hash = '#/', { welcome = false } = {}) {
  window.location.hash = hash
  if (!welcome) localStorage.setItem('just-tracker-welcome-done', 'true')
  const storage = createMemoryStorage({ ...emptyData(), ...data })
  const view = render(
    <StoreProvider storage={storage}>
      <RouterProvider router={createHashRouter(routes)} />
    </StoreProvider>,
  )
  await screen.findByRole(welcome ? 'heading' : 'navigation', { name: welcome ? 'Welcome' : 'Sections' })
  return { user: userEvent.setup(), storage, ...view }
}

const section = (name) => screen.getByRole('link', { name })
const cell = (container, day) => container.querySelector(`[data-day="${day}"]`)
const rowOf = (aim) => within(screen.getByRole('link', { name: aim }).closest('li'))

describe('from an empty app to a green day', () => {
  it('opens on Overview, plans a goal, logs it, and colors the day', async () => {
    const { user, storage, container } = await start()
    expect(section('Overview')).toHaveAttribute('aria-current', 'page')
    expect(cell(container, today)).toHaveAttribute('data-level', '0')

    await user.click(screen.getByRole('link', { name: 'Plan a goal' }))
    const aim = await screen.findByLabelText('Aim')
    expect(aim).toHaveFocus()
    await user.type(aim, 'Read')
    await user.clear(screen.getByLabelText('Number'))
    await user.type(screen.getByLabelText('Number'), '4')
    await user.type(screen.getByLabelText(/Of what/), 'pages')
    expect(screen.getByText('Reads as: 4 pages a day')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(storage.peek().goals).toHaveLength(1)
    expect(aim).toHaveValue('')
    expect(aim).toHaveFocus()

    await user.click(section('Overview'))
    const read = await waitFor(() => rowOf('Read'))
    await user.click(read.getByRole('button', { name: 'Add 1' }))
    expect(read.getByText('25%')).toBeInTheDocument()
    expect(cell(container, today)).toHaveAttribute('data-level', '2')

    await user.clear(read.getByRole('textbox'))
    await user.type(read.getByRole('textbox'), '4{Enter}')
    expect(cell(container, today)).toHaveAttribute('data-level', '10')
    expect(Object.values(storage.peek().log[today])).toEqual([4])
  })

  it('says what is wrong with a goal and goes to the field', async () => {
    const { user, storage } = await start({}, '#/plan')
    await user.click(await screen.findByRole('button', { name: 'Add goal' }))
    expect(screen.getByLabelText('Aim')).toHaveFocus()
    expect(screen.getByLabelText('Aim')).toHaveAccessibleDescription('Write what you want to do.')

    await user.type(screen.getByLabelText('Aim'), 'Read')
    await user.clear(screen.getByLabelText('Number'))
    await user.type(screen.getByLabelText('Number'), '0')
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(screen.getByLabelText('Number')).toHaveAccessibleDescription('The number must be more than 0.')
    expect(storage.peek().goals).toHaveLength(0)
  })
})

describe('Overview', () => {
  it('repairs a past day, and only that day', async () => {
    const { user, storage, container } = await start({ goals: [water, sugar] })
    await user.click(cell(container, yesterday))
    expect(await screen.findByRole('heading', { name: 'Yesterday' })).toBeVisible()
    expect(rowOf('No sugar').getByText('Missed')).toBeVisible()

    await user.click(rowOf('No sugar').getByRole('button', { name: /Mark done/ }))
    expect(storage.peek().log).toEqual({ [yesterday]: { sugar: 1 } })
    expect(cell(container, yesterday)).toHaveAttribute('data-level', '5')
    expect(cell(container, today)).toHaveAttribute('data-level', '0')

    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeVisible()
  })

  it('moves through the year with the keyboard and never past today', async () => {
    const { user, container } = await start({ goals: [water] })
    cell(container, today).focus()
    await user.keyboard('{ArrowDown}')
    expect(cell(container, today)).toHaveFocus()
    await user.keyboard('{Home}')
    expect(cell(container, '2026-01-01')).toHaveFocus()
    await user.keyboard('{End}{Enter}')
    expect(cell(container, today)).toHaveFocus()
  })

  it('shows the year split by month or as one strip, and remembers which', async () => {
    const { user, container, unmount } = await start({ goals: [water] })
    const layout = (root) => root.querySelector('.year-grid').dataset.layout
    expect(layout(container)).toBe('split')
    expect(screen.getByRole('radio', { name: 'Split by month' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'Collapsed' }))
    expect(layout(container)).toBe('collapsed')
    unmount()
    const again = await start({ goals: [water] })
    expect(layout(again.container)).toBe('collapsed')
  })

  it('shows the last twelve months across New Year, and remembers it', async () => {
    vi.setSystemTime(new Date(2027, 0, 1, 12))
    const log = { '2026-12-31': { sugar: 1 } }
    const { user, container, unmount } = await start({ goals: [sugar], log })
    expect(cell(container, '2026-12-31')).toBeNull()

    await user.click(within(container.querySelector('.year')).getByRole('button', { name: 'Last 12 months' }))
    expect(screen.getByRole('heading', { name: 'Last 12 months' })).toBeVisible()
    expect(screen.getByText('Feb 2026 to Jan 2027')).toBeVisible()
    expect(cell(container, '2026-12-31')).toHaveAttribute('data-level', '10')
    expect(container.querySelectorAll('.month')).toHaveLength(12)

    // Arrow keys cross New Year, and stop at today and at the first day.
    cell(container, '2027-01-01').focus()
    await user.keyboard('{ArrowUp}')
    expect(cell(container, '2026-12-31')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(cell(container, '2027-01-01')).toHaveFocus()
    await user.keyboard('{Home}{ArrowLeft}')
    expect(cell(container, '2026-02-01')).toHaveFocus()

    unmount()
    const again = await start({ goals: [sugar], log })
    await user.click(cell(again.container, '2026-12-31'))
    expect(await screen.findByRole('heading', { name: 'Yesterday' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Last 12 months' })).toBeVisible()
  })

  it('leaves the last twelve months for a year or for an older day', async () => {
    localStorage.setItem('just-tracker-year-span', '"recent"')
    const old = { ...sugar, startsOn: '2025-01-01' }
    const { user, container } = await start({ goals: [old] }, '#/?day=2025-03-04')
    const title = container.querySelector('#year-number')
    expect(title).toHaveTextContent('2025')
    expect(cell(container, '2025-03-04')).toHaveAttribute('aria-pressed', 'true')

    // Asked for, they show even though that day is not among them.
    await user.click(screen.getByRole('button', { name: 'Year after' }))
    await user.click(within(container.querySelector('.year')).getByRole('button', { name: 'Last 12 months' }))
    expect(cell(container, '2025-07-01')).toBeInTheDocument()
    expect(cell(container, '2025-06-30')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'The year 2026' }))
    expect(title).toHaveTextContent('2026')
    expect(localStorage.getItem('just-tracker-year-span')).toBe('"year"')
  })

  it('saves the year as a picture, without names, and says when it can’t', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn(() => 'blob:picture')
    drawYear.mockResolvedValueOnce(new Blob(['png']))
    const { user } = await start({ goals: [sugar], log: { [yesterday]: { sugar: 1 } } })
    await user.click(screen.getByRole('button', { name: 'Save as picture' }))
    await waitFor(() => expect(click).toHaveBeenCalledOnce())
    expect(URL.createObjectURL.mock.calls[0][0].name).toBe('just-tracker-2026.png')

    const { levelOf, ...asked } = drawYear.mock.lastCall[0]
    expect(asked).toMatchObject({ title: '2026', sum: '1 active day, 1 with every goal done', layout: 'split' })
    expect(JSON.stringify(asked)).not.toContain('No sugar')
    expect([levelOf(yesterday), levelOf(today), levelOf(addDays(today, 1)), levelOf('2026-01-01')]).toEqual([10, 0, null, null])
    // It is not a copy of the data, so it doesn't count as one.
    expect(localStorage.getItem('just-tracker-file-saved')).toBeNull()

    drawYear.mockRejectedValueOnce(new Error('no canvas'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await user.click(screen.getByRole('button', { name: 'Save as picture' }))
    expect(await screen.findByText('The picture could not be made in this browser.')).toBeVisible()
    vi.restoreAllMocks()
  })

  it('keeps what other days added when a total is typed', async () => {
    const log = { [yesterday]: { trip: 1 } }
    const { user, storage } = await start({ goals: [{ ...trip, startsOn: yesterday }], log })
    const field = rowOf('Visit grandmother').getByRole('textbox')
    await user.clear(field)
    await user.type(field, '0{Enter}')
    expect(storage.peek().log).toEqual(log)
    expect(await screen.findByText(/Other days already add up to 1/)).toBeVisible()

    await user.clear(field)
    await user.type(field, '4{Enter}')
    expect(storage.peek().log).toEqual({ ...log, [today]: { trip: 3 } })
    expect(field).toHaveValue('4')
  })
})

describe('the week above the goals of the day', () => {
  const week = () => within(screen.getByRole('group', { name: 'Pick a day' }))

  it('says how each day went, and a tap on one shows its goals', async () => {
    const { user, storage } = await start({ goals: [sugar, water], log: { [yesterday]: { sugar: 1, water: 4 } } })
    expect(week().getByRole('button', { name: /10 June 2026/ })).toHaveAttribute('aria-pressed', 'true')
    const before = week().getByRole('button', { name: /9 June 2026, 75%, 1 of 2 daily goals done/ })
    // Tomorrow can't be logged yet.
    expect(week().getByRole('button', { name: /11 June 2026/ })).toBeDisabled()

    await user.click(before)
    expect(before).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/What you log now counts for Tuesday,? 9 June/)).toBeVisible()
    await user.click(rowOf('Drink water').getByRole('button', { name: 'Add 1' }))
    expect(storage.peek().log[yesterday].water).toBe(5)
  })

  it('goes back a week at a time, to the first one with goals, and never past today', async () => {
    const { user } = await start({ goals: [water] })
    const back = () => week().getByRole('button', { name: 'Week before' })
    const on = () => week().getByRole('button', { name: 'Week after' })
    expect(on()).toBeDisabled()
    await user.click(back())
    expect(week().getByRole('button', { name: /3 June 2026/ })).toHaveAttribute('aria-pressed', 'true')
    expect(back()).toBeDisabled()
    await user.click(on())
    expect(week().getByRole('button', { name: /10 June 2026/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('marks how much of a week, month or year is behind, and says it in words', async () => {
    await start({ goals: [trip] })
    const year = screen.getByRole('region', { name: 'This year' })
    expect(within(year).getByText('2026, day 161 of 365')).toBeVisible()
    expect(year.querySelector('.lane-now').style.getPropertyValue('--now')).toBe(String(161 / 365))
    // Nothing done by June: the lane shows the time to catch up with, and the row says it.
    expect(year.querySelector('.lane-gap')).toBeInTheDocument()
    expect(within(year).getByText(', 0%, not started, behind so far')).toBeInTheDocument()
  })

  it('is not behind once enough is done', async () => {
    await start({ goals: [trip], log: { [today]: { trip: 1 } } })
    const year = screen.getByRole('region', { name: 'This year' })
    expect(year.querySelector('.lane-gap')).toBeNull()
    expect(within(year).getByText(', 50%, in progress')).toBeInTheDocument()
  })
})

describe('in a phone’s window', () => {
  beforeEach(() => {
    localStorage.setItem('just-tracker-sidebar-left', JSON.stringify({ open: false, width: 248 }))
    vi.stubGlobal('matchMedia', (query) => ({
      matches: Number(/max-width: (\d+)px/.exec(query)?.[1] ?? 0) >= 390,
      addEventListener() {},
      removeEventListener() {},
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('starts with the goals of the day, and the year comes after', async () => {
    await start({ goals: [water, trip] })
    const titles = screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)
    expect(titles.indexOf('Today')).toBeGreaterThan(-1)
    expect(titles.indexOf('Today')).toBeLessThan(titles.indexOf('2026'))
    expect(titles.indexOf('2026')).toBeLessThan(titles.indexOf('This year'))
  })

  it('shows the list in Plan, opens the form on its own, and comes back once a goal is in', async () => {
    const { user, storage } = await start({ goals: [water] }, '#/plan')
    const list = await screen.findByRole('heading', { name: 'Plan', level: 1 })
    expect(screen.getByLabelText('Aim')).not.toBeVisible()

    await user.click(screen.getByRole('link', { name: 'New goal' }))
    expect(screen.getByLabelText('Aim')).toBeVisible()
    expect(screen.getByLabelText('Aim')).toHaveFocus()
    expect(list).not.toBeVisible()
    await user.keyboard('Stre')

    // A look at the list loses nothing.
    await user.click(screen.getByRole('link', { name: 'All goals' }))
    expect(list).toBeVisible()
    expect(document.getElementById('main')).toHaveFocus()
    await user.click(screen.getByRole('link', { name: 'New goal' }))
    expect(screen.getByLabelText('Aim')).toHaveValue('Stre')
    await user.type(screen.getByLabelText('Aim'), 'tch')
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(storage.peek().goals[1]).toMatchObject({ aim: 'Stretch' })
    expect(screen.getByRole('heading', { name: 'Plan', level: 1 })).toBeVisible()
    expect(await screen.findByText('Added: Stretch')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Add another' }))
    expect(screen.getByLabelText('Aim')).toBeVisible()
    expect(screen.getByLabelText('Aim')).toHaveValue('')
  })

  it('takes the sidebar off the page once something in it is picked, not when a folder opens', async () => {
    const { user } = await start({ goals: [water] }, '#/plan')
    const bar = document.getElementById('sidebar-left')
    await user.click(screen.getByRole('button', { name: 'Section sidebar' }))
    await user.click(within(bar).getByRole('button', { name: /Daily/ }))
    expect(bar.hidden).toBe(false)
    await user.click(within(bar).getByRole('button', { name: /Daily/ }))
    await user.click(within(bar).getByRole('link', { name: 'Drink water' }))
    expect(bar.hidden).toBe(true)
    expect(screen.getByRole('heading', { name: 'Change goal' })).toBeVisible()
  })
})

describe('Plan', () => {
  it('gives a score only to goals that are asked for today, and past ones keep how they ended', async () => {
    const one = (aim, fields) => ({ ...createGoal({ aim, period: 'day', number: 1, startsOn: addDays(today, -7), ...fields }), id: aim })
    const goals = [
      one('Every day'),
      one('On Wednesdays', { weekdays: [3] }),
      one('On Mondays', { weekdays: [1] }),
      one('Tomorrow', { repeats: false, startsOn: addDays(today, 1) }),
      one('Kept', { repeats: false, startsOn: yesterday }),
      one('Forgotten', { repeats: false, startsOn: yesterday }),
      { ...one('Given up'), stoppedOn: yesterday },
    ]
    await start({ goals, log: { [yesterday]: { Kept: 1 } } }, '#/plan')
    const list = await screen.findByRole('region', { name: 'Daily' })
    const item = (aim) => within(list.parentElement).getByRole('link', { name: new RegExp(`^${aim}`) })
    const scored = (aim) => Boolean(item(aim).querySelector('.lane-fill'))
    expect(goals.map(({ aim }) => [aim, scored(aim), item(aim).dataset.state])).toEqual([
      ['Every day', true, 'idle'],
      ['On Wednesdays', true, 'idle'],
      ['On Mondays', false, 'idle'],
      ['Tomorrow', false, 'idle'],
      ['Kept', true, 'done'],
      ['Forgotten', true, 'missed'],
      ['Given up', false, 'idle'],
    ])
  })

  it('locks the period once there is progress, and keeps past scores when the number changes', async () => {
    const { user, storage, container } = await start(
      { goals: [water], log: { [yesterday]: { water: 8 } } },
      '#/plan/water',
    )
    expect(await screen.findByRole('radio', { name: 'Week' })).toBeDisabled()
    await user.clear(screen.getByLabelText('Number'))
    await user.type(screen.getByLabelText('Number'), '10')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(storage.peek().goals[0].numbers.at(-1)).toEqual({ from: today, value: 10 })
    await user.click(section('Overview'))
    await waitFor(() => expect(cell(container, yesterday)).toHaveAttribute('data-level', '10'))
  })

  it('stops, starts again, and deletes', async () => {
    const { user, storage } = await start({ goals: [water], log: { [yesterday]: { water: 8 } } }, '#/plan/water')
    await user.click(await screen.findByRole('button', { name: 'Stop this goal' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop goal' }))
    expect(storage.peek().goals[0].stoppedOn).toBe(today)

    await user.click(await within(screen.getByRole('main')).findByRole('link', { name: /Drink water/ }))
    await user.click(await screen.findByRole('button', { name: 'Start again' }))
    expect(storage.peek().goals).toHaveLength(2)
    expect(storage.peek().goals[1]).toMatchObject({ aim: 'Drink water', startsOn: today, stoppedOn: null })

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete goal' }))
    expect(storage.peek().goals).toHaveLength(1)
    expect(storage.peek().log).toEqual({ [yesterday]: { water: 8 } })
  })

  it('keeps a half-written goal when Plan is opened again, and starts over when asked to', async () => {
    const { user } = await start()
    await user.click(screen.getByRole('link', { name: 'Plan a goal' }))
    await user.type(await screen.findByLabelText('Aim'), 'Learn to')
    await user.click(section('Plan'))
    expect(screen.getByLabelText('Aim')).toHaveValue('Learn to')
    await user.click(screen.getByRole('link', { name: 'New goal' }))
    await waitFor(() => expect(screen.getByLabelText('Aim')).toHaveValue(''))
    expect(screen.getByLabelText('Aim')).toHaveFocus()
  })

  it('opens a starter goal from a tracker, ready to add', async () => {
    const { user } = await start({}, '#/trackers/family')
    await user.click(await screen.findByRole('link', { name: /Call my parents/ }))
    expect(await screen.findByLabelText('Aim')).toHaveValue('Call my parents')
    expect(screen.getByRole('radio', { name: 'Week' })).toBeChecked()
    expect(screen.getByLabelText('Number')).toHaveValue('2')
  })
})

describe('Days of the week and one-date aims', () => {
  // Today, 10 June 2026, is a Wednesday.
  const book = {
    ...createGoal({ aim: 'Start the AI book', period: 'day', number: 1, repeats: false, startsOn: yesterday }),
    id: 'book',
  }

  it('plans an aim for Mondays that counts only on Mondays and shows up ahead', async () => {
    const { user, storage } = await start({ goals: [water] }, '#/plan')
    await user.type(await screen.findByLabelText('Aim'), 'Programming')
    await user.click(screen.getByRole('radio', { name: 'Some days' }))
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toHaveFocus()
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toHaveAccessibleDescription('Pick at least one day.')

    await user.click(screen.getByRole('checkbox', { name: 'Monday' }))
    expect(screen.getByText('Reads as: every Monday')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(storage.peek().goals[1]).toMatchObject({ aim: 'Programming', repeats: true, weekdays: [1] })

    await user.click(section('Overview'))
    const today = await screen.findByRole('region', { name: 'Today' })
    expect(within(today).queryByText('Programming')).toBeNull()
    const ahead = screen.getByRole('region', { name: 'Coming up' })
    await user.click(within(ahead).getByRole('button', { name: 'Show 4 more days' }))
    expect(within(ahead).getByRole('button', { name: 'Any time Programming' })).toBeVisible()
    expect(within(ahead).getAllByRole('button', { name: 'Any time Drink water' })).toHaveLength(7)
    expect(within(ahead).getByRole('heading', { name: /^Monday,? 15 June 2026$/ })).toBeInTheDocument()
  })

  it('plans an aim for tomorrow with one tap', async () => {
    const { user, storage } = await start({}, '#/plan')
    await user.type(await screen.findByLabelText('Aim'), 'Start the AI book')
    await user.click(screen.getByRole('radio', { name: 'One date' }))
    await user.click(screen.getByRole('button', { name: 'Tomorrow' }))
    expect(screen.getByText('Reads as: on 11 June 2026')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(storage.peek().goals[0]).toMatchObject({ repeats: false, weekdays: null, startsOn: addDays(today, 1) })
    expect(await screen.findByRole('heading', { name: 'On a date' })).toBeVisible()
  })

  it('moves a missed aim once, and never again', async () => {
    const { user, storage } = await start({ goals: [book] })
    const missed = await screen.findByRole('region', { name: 'Not done on their day' })
    await user.click(within(missed).getByRole('button', { name: 'Do “Start the AI book” today' }))
    expect(storage.peek().goals[0]).toMatchObject({ startsOn: today, movedFrom: yesterday })
    expect(screen.queryByRole('region', { name: 'Not done on their day' })).toBeNull()
    expect(rowOf('Start the AI book')).toBeTruthy()

    await user.click(screen.getByRole('link', { name: 'Start the AI book' }))
    expect(await screen.findByText(/so today is the day/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Move to tomorrow' })).toBeNull()
    expect(screen.getByLabelText('On')).toBeDisabled()
  })

  it('offers no fresh start for a missed aim, only the one move', async () => {
    const { user, storage } = await start({ goals: [book] }, '#/plan/book')
    expect(await screen.findByText(/Not done on its day/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Start again' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Pick a day' }))
    await user.click(screen.getByRole('button', { name: 'Move' }))
    expect(storage.peek().goals[0]).toMatchObject({ startsOn: addDays(today, 1), movedFrom: yesterday })
  })

  it('shows the week as a board and adds an aim to a weekday from it', async () => {
    const monday = {
      ...createGoal({ aim: 'Programming', period: 'day', number: 1, weekdays: [1], startsOn: today }),
      id: 'm',
    }
    const { user, storage } = await start({ goals: [water, monday] }, '#/plan')
    await user.click(await screen.findByRole('radio', { name: 'Week board' }))
    const board = await screen.findByRole('region', { name: 'Your week' })
    const mondayColumn = within(board).getByRole('heading', { name: 'Monday' }).closest('li')
    expect(within(mondayColumn).getByRole('link', { name: 'Programming' })).toBeVisible()
    // The aim for every day is in all seven.
    expect(within(board).getAllByRole('link', { name: 'Drink water' })).toHaveLength(7)

    await user.click(within(board).getByRole('link', { name: 'New aim for Thursdays' }))
    expect(await screen.findByRole('radio', { name: 'Some days' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Thursday' })).toBeChecked()
    await user.type(screen.getByLabelText('Aim'), 'Read news')
    await user.click(screen.getByRole('button', { name: 'Add goal' }))
    expect(storage.peek().goals[2]).toMatchObject({ aim: 'Read news', weekdays: [4] })
    expect(within(board).getByRole('link', { name: 'Read news' })).toBeVisible()
  })
})

describe('Achievements', () => {
  it('turns a reached goal into a story, from the message, on any page', async () => {
    const { user, storage } = await start({ goals: [trip], log: { [today]: { trip: 1 } } })
    await user.click(rowOf('Visit grandmother').getByRole('button', { name: 'Add 1' }))
    expect(await screen.findByText('Goal reached: Visit grandmother')).toBeVisible()
    await user.click(section('Achievements'))
    expect(await screen.findByText('2 times in one year')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Write the story' }))
    expect(await screen.findByLabelText('What did you achieve?')).toHaveValue('Visit grandmother')
    await user.type(screen.getByRole('textbox', { name: /The story/ }), 'She taught me to bake bread.')
    await user.click(screen.getByRole('button', { name: 'Save story' }))

    expect(await screen.findByText('She taught me to bake bread.')).toBeVisible()
    expect(screen.queryByText('2 times in one year')).not.toBeInTheDocument()
    expect(storage.peek().stories).toHaveLength(1)
    expect(storage.peek().stories[0]).toMatchObject({ date: today, goal: { id: 'trip' } })
  })

  it('asks before unsaved writing is lost', async () => {
    const { user, storage } = await start({}, '#/achievements')
    await user.click(await screen.findByRole('button', { name: 'New story' }))
    await user.type(await screen.findByLabelText('What did you achieve?'), 'Learned to swim')
    await user.click(section('Plan'))
    expect(await screen.findByRole('heading', { name: 'Leave without saving the story?' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Stay here' }))
    expect(screen.getByLabelText('What did you achieve?')).toHaveValue('Learned to swim')
    await user.click(screen.getByRole('button', { name: 'Save story' }))
    expect(await screen.findByRole('heading', { name: 'Learned to swim' })).toBeVisible()
    expect(storage.peek().stories[0].title).toBe('Learned to swim')
  })
})

describe('Profile', () => {
  it('opens a file only after showing what it replaces', async () => {
    const here = { ...emptyData(), profile: { ...emptyData().profile, name: 'This laptop' }, goals: [water] }
    const there = { ...emptyData(), profile: { ...emptyData().profile, name: 'My desktop' }, goals: [sugar, trip] }
    const { user, storage } = await start(here, '#/profile')
    const picker = await screen.findByLabelText('Just-Tracker file')

    await user.upload(picker, new File(['{"hello":1}'], 'other.json', { type: 'application/json' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This is not a Just-Tracker file.')

    await user.upload(picker, new File([toBackup(there)], 'desktop.json', { type: 'application/json' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Replace what is on this device?' }))
    expect(dialog.getByRole('row', { name: 'Goals 1 2' })).toBeVisible()
    expect(storage.peek().profile.name).toBe('This laptop')

    await user.click(dialog.getByRole('button', { name: 'Replace with the file' }))
    expect(await screen.findByRole('heading', { name: 'My desktop' })).toBeVisible()
    expect(storage.peek().goals.map((goal) => goal.id)).toEqual(['sugar', 'trip'])
  })
})

describe('Welcome, on a new device', () => {
  it('starts fresh with a name and goes to Plan', async () => {
    const { user, storage } = await start({}, '#/', { welcome: true })
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Your name'), 'Ann')
    await user.click(screen.getByRole('button', { name: 'Start fresh' }))
    expect(await screen.findByRole('navigation', { name: 'Sections' })).toBeVisible()
    expect(section('Plan')).toHaveAttribute('aria-current', 'page')
    expect(storage.peek().profile.name).toBe('Ann')
    expect(localStorage.getItem('just-tracker-welcome-done')).toBe('true')
  })

  it('brings everything back from a file', async () => {
    const there = { ...emptyData(), profile: { ...emptyData().profile, name: 'My phone' }, goals: [water, sugar] }
    const { user, storage } = await start({}, '#/', { welcome: true })

    await user.upload(
      screen.getByLabelText('Just-Tracker file'),
      new File([toBackup(there)], 'phone.json', { type: 'application/json' }),
    )
    const dialog = within(await screen.findByRole('dialog', { name: 'Replace what is on this device?' }))
    await user.click(dialog.getByRole('button', { name: 'Replace with the file' }))
    expect(await screen.findByRole('navigation', { name: 'Sections' })).toBeVisible()
    expect(storage.peek().goals.map((goal) => goal.id)).toEqual(['water', 'sugar'])
  })

  it('is not shown where there is data already, or in the demo', async () => {
    const open = (data, demo) =>
      render(
        <StoreProvider storage={createMemoryStorage({ ...emptyData(), ...data })} demo={demo}>
          <RouterProvider router={createHashRouter(routes)} />
        </StoreProvider>,
      )
    const withData = open({ goals: [water] }, false)
    expect(await screen.findByRole('navigation', { name: 'Sections' })).toBeVisible()
    withData.unmount()
    open({}, true)
    expect(await screen.findByRole('navigation', { name: 'Sections' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Welcome' })).not.toBeInTheDocument()
    expect(localStorage.getItem('just-tracker-welcome-done')).toBeNull()
  })
})

describe('your data file', () => {
  it('reminds to save a file after a week, and Later quiets it', async () => {
    const { user } = await start({ goals: [water] })
    const reminder = () => screen.queryByRole('region', { name: 'Keep a copy of your data' })
    expect(reminder()).toBeVisible()
    await user.click(within(reminder()).getByRole('button', { name: 'Later' }))
    expect(reminder()).not.toBeInTheDocument()
  })

  it('remembers when the file was saved, and the reminder goes', async () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn(() => 'blob:file')
    URL.revokeObjectURL = vi.fn()
    const { user } = await start({ goals: [water] }, '#/profile')
    expect(screen.getByText(/never on this device/)).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Save file' }))
    expect(screen.getByText(/Last saved to a file: 10 June 2026/)).toBeVisible()
    await user.click(section('Overview'))
    expect(screen.queryByRole('region', { name: 'Keep a copy of your data' })).not.toBeInTheDocument()
  })
})

describe('syncing two devices', () => {
  const me = { id: 'phone1', name: 'My phone' }
  const secret = 'ab'.repeat(32)
  beforeEach(async () => {
    vi.stubGlobal('RTCPeerConnection', class {})
    closeSync()
    await forgetEverything()
  })
  afterEach(() => vi.unstubAllGlobals())

  /** Another device that says yes to everything. Its data ends up in `data`. */
  function phoneWith(data, known) {
    const phone = { data: { ...emptyData(), ...data }, links: null, done: null }
    openCodeLink.mockImplementation(async () => {
      const links = createLinkPair()
      phone.links = links
      phone.done = exchange(links[1], {
        me,
        getData: () => phone.data,
        findDevice: () => known,
        confirm: async () => true,
        apply: async (theirs) => {
          const before = phone.data
          phone.data = mergeData(before, theirs)
          return describeMerge(before, phone.data)
        },
      })
      phone.done.catch(() => {})
      return links[0]
    })
    return phone
  }
  const dialog = () => within(screen.getByRole('dialog', { name: 'Sync devices' }))
  const ids = (data) => data.goals.map((goal) => goal.id).sort()

  it('mixes both with a typed code, says what came, and can undo it', async () => {
    const phone = phoneWith({ goals: [sugar, trip], log: { [today]: { sugar: 1 } } })
    const { user, storage } = await start({ goals: [water], log: { [today]: { water: 3 } } }, '#/profile')
    await user.click(await screen.findByRole('button', { name: 'Sync a device' }))
    await user.click(dialog().getByRole('button', { name: /^Enter a code/ }))

    const field = dialog().getByLabelText('The code on your other device')
    expect(field).toHaveFocus()
    await user.type(field, 'k7-qf!')
    expect(field).toHaveValue('K7QF')
    await user.click(dialog().getByRole('button', { name: 'Connect' }))
    expect(dialog().getByRole('alert')).toHaveTextContent('8 letters and numbers')
    await user.type(field, '3m9x{Enter}')

    expect(await dialog().findByRole('heading', { name: 'Mix with My phone?' })).toBeVisible()
    expect(dialog().getByRole('row', { name: 'Goals 1 2' })).toBeVisible()
    expect(ids(storage.peek())).toEqual(['water'])
    await user.click(dialog().getByRole('button', { name: 'Mix both' }))

    expect(await dialog().findByRole('heading', { name: 'Both devices are the same now' })).toBeVisible()
    expect(dialog().getAllByRole('listitem').map((item) => item.textContent)).toEqual(['1 log', '2 new goals'])
    expect(ids(storage.peek())).toEqual(['sugar', 'trip', 'water'])
    expect(storage.peek().log[today]).toEqual({ water: 3, sugar: 1 })
    await waitFor(() => expect(phone.data).toEqual(storage.peek()))

    await user.click(dialog().getByRole('button', { name: 'Done' }))
    expect(screen.getByText('My phone', { selector: 'b' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Undo last sync' }))
    await user.click(screen.getByRole('button', { name: 'Undo the sync' }))
    await waitFor(() => expect(ids(storage.peek())).toEqual(['water']))
    expect(screen.queryByRole('button', { name: 'Undo last sync' })).not.toBeInTheDocument()
  })

  it('changes nothing when the user says no', async () => {
    const phone = phoneWith({ goals: [sugar] })
    const { user, storage } = await start({ goals: [water] }, '#/profile')
    await user.click(await screen.findByRole('button', { name: 'Sync a device' }))
    await user.click(dialog().getByRole('button', { name: /^Show a code/ }))
    await user.click(await dialog().findByRole('button', { name: 'No' }))
    expect(screen.queryByRole('dialog', { name: 'Sync devices' })).not.toBeInTheDocument()
    expect(ids(storage.peek())).toEqual(['water'])
    expect(ids(phone.data)).toEqual(['sugar'])
  })

  describe('with two different names', () => {
    const named = (name, goals) => ({ goals, profile: { ...emptyData().profile, name } })
    const connect = async (user) => {
      await user.click(await screen.findByRole('button', { name: /^Sync (a|another) device$/ }))
      await user.click(dialog().getByRole('button', { name: /^Show a code/ }))
    }
    const mix = async (user) => {
      await connect(user)
      await user.click(await dialog().findByRole('button', { name: 'Both are mine' }))
      await dialog().findByRole('heading', { name: 'Use one name on both?' })
    }

    it('warns first, and stopping copies nothing', async () => {
      const phone = phoneWith(named('Bob', [sugar]))
      const { user, storage } = await start(named('Ann', [water]), '#/profile')
      await connect(user)
      expect(await dialog().findByRole('heading', { name: 'Are both devices yours?' })).toBeVisible()
      expect(dialog().getByRole('alert')).toHaveTextContent('The names are different: Ann here and Bob on My phone.')
      await user.click(dialog().getByRole('button', { name: 'Stop' }))
      await expect(phone.done).rejects.toThrow(/stopped/)
      expect(ids(storage.peek())).toEqual(['water'])
      expect(ids(phone.data)).toEqual(['sugar'])
    })

    it('asks after the sync, and one answer changes both devices', async () => {
      const phone = phoneWith(named('Bob', [sugar]))
      const { user, storage } = await start(named('Ann', [water]), '#/profile')
      await mix(user)
      expect(storage.peek().profile.name).toBe('Ann')
      const told = (await phone.done).hearName()
      await user.click(dialog().getByRole('button', { name: 'Bob' }))
      expect(await dialog().findByText('Both devices say Bob now.')).toHaveFocus()
      expect(storage.peek().profile.name).toBe('Bob')
      expect(await told).toBe('Bob')
    })

    it('takes the answer from the other device, also after the dialog was closed here', async () => {
      const phone = phoneWith(named('Bob', [sugar]))
      const { user, storage } = await start(named('Ann', [water]), '#/profile')
      await mix(user)
      await user.click(dialog().getByRole('button', { name: 'Done' }))
      await (await phone.done).tellName('Bob')
      await waitFor(() => expect(storage.peek().profile.name).toBe('Bob'))
    })

    it('says so when the other device can no longer be changed', async () => {
      const phone = phoneWith(named('Bob', [sugar]))
      const { user } = await start(named('Ann', [water]), '#/profile')
      await mix(user)
      act(() => phone.links.cut())
      await user.click(dialog().getByRole('button', { name: 'Ann' }))
      expect(await dialog().findByText(/My phone was already closed/)).toBeVisible()
    })

    it('keeps both names when asked to, and does not ask again', async () => {
      phoneWith(named('Bob', [sugar]))
      const { user, storage } = await start(named('Ann', [water]), '#/profile')
      await mix(user)
      await user.click(dialog().getByRole('button', { name: 'Keep both names' }))
      expect(await dialog().findByText('The names stay: Ann here, Bob on My phone.')).toBeVisible()
      await user.click(dialog().getByRole('button', { name: 'Done' }))

      await user.click(screen.getByRole('button', { name: 'Sync with My phone' }))
      expect(await dialog().findByRole('heading', { name: 'Both devices are the same now' })).toBeVisible()
      expect(dialog().queryByRole('heading', { name: 'Use one name on both?' })).not.toBeInTheDocument()
      expect(storage.peek().profile.name).toBe('Ann')
    })

    it('forgets the other device when the first sync is undone, and no longer listens to it', async () => {
      const phone = phoneWith(named('Bob', [sugar]))
      const { user, storage } = await start(named('Ann', [water]), '#/profile')
      await mix(user)
      await user.click(dialog().getByRole('button', { name: 'Undo' }))
      await waitFor(() => expect(ids(storage.peek())).toEqual(['water']))
      expect(screen.queryByRole('button', { name: 'Sync with My phone' })).not.toBeInTheDocument()
      await expect((await phone.done).tellName('Bob')).rejects.toThrow()
      expect(storage.peek().profile.name).toBe('Ann')
    })
  })

  it('fills a new device from Welcome', async () => {
    const profile = { ...emptyData().profile, name: 'Ann' }
    phoneWith({ goals: [water, sugar], profile })
    const { user, storage } = await start({}, '#/', { welcome: true })
    await user.click(screen.getByRole('button', { name: 'Copy from my other device' }))
    await user.click(dialog().getByRole('button', { name: /^Show a code/ }))
    await user.click(await dialog().findByRole('button', { name: 'Mix both' }))

    // The dialog stays while the app takes the place of Welcome behind it.
    expect(await dialog().findByRole('heading', { name: 'Both devices are the same now' })).toBeVisible()
    await user.click(dialog().getByRole('button', { name: 'Done' }))
    expect(await screen.findByRole('navigation', { name: 'Sections' })).toBeVisible()
    expect(storage.peek().profile.name).toBe('Ann')
  })

  it('reminds only after a first sync and a week, and syncs without a code', async () => {
    const reminder = (days) => screen.queryByRole('region', { name: `Last synced with My phone ${days} days ago` })
    const syncedAgo = async (days) => {
      await rememberDevice({ ...me, secret }, new Date(Date.now() - days * 86_400_000))
      await loadDevices()
    }
    const { user, storage } = await start({ goals: [water] })
    expect(screen.queryByRole('button', { name: 'Sync now' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Keep a copy of your data' })).toBeVisible()

    await act(() => syncedAgo(6))
    expect(reminder(6)).not.toBeInTheDocument()
    await act(() => syncedAgo(8))
    expect(reminder(8)).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Keep a copy of your data' })).not.toBeInTheDocument()

    phoneWith({ goals: [sugar] }, { secret })
    await user.click(screen.getByRole('button', { name: 'Sync now' }))
    expect(await dialog().findByRole('heading', { name: 'Both devices are the same now' })).toBeVisible()
    expect(ids(storage.peek())).toEqual(['sugar', 'water'])
    await user.click(dialog().getByRole('button', { name: 'Done' }))
    expect(reminder(8)).not.toBeInTheDocument()

    await act(() => syncedAgo(8))
    await user.click(within(reminder(8)).getByRole('button', { name: 'Later' }))
    expect(reminder(8)).not.toBeInTheDocument()
  })
})

describe('around the page', () => {
  it('offers a new version without forcing it', async () => {
    await start()
    expect(screen.queryByText(/A new version/)).not.toBeInTheDocument()
    act(() => markUpdateReady())
    expect(screen.getByText(/A new version of Just-Tracker is ready/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeVisible()
    resetUpdate()
  })

  it('hides and shows both sidebars with the keyboard, and remembers', async () => {
    const { user } = await start({ goals: [water] })
    const left = document.getElementById('sidebar-left')
    const right = document.getElementById('sidebar-right')
    expect([left.hidden, right.hidden]).toEqual([false, true])
    await user.keyboard('{Control>}[KeyB]{/Control}')
    await user.keyboard('{Control>}{Alt>}[KeyB]{/Alt}{/Control}')
    expect([left.hidden, right.hidden]).toEqual([true, false])
    expect(JSON.parse(localStorage.getItem('just-tracker-sidebar-left')).open).toBe(false)
  })

  it('switches between day and night, and remembers', async () => {
    const { user } = await start()
    await user.click(screen.getByRole('button', { name: /Switch to night mode/ }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'night')
    await user.click(screen.getByRole('button', { name: /Switch to day mode/ }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'day')
    expect(localStorage.getItem('just-tracker-theme')).toBe('"day"')
  })

  it('warns when saving fails, and never writes over data it could not read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const full = { ...createMemoryStorage(), save: () => Promise.reject(new Error('disk full')) }
    const first = render(
      <StoreProvider storage={full}>
        <RouterProvider router={createHashRouter(routes)} />
      </StoreProvider>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Your changes are not being saved')
    first.unmount()

    const save = vi.fn()
    render(
      <StoreProvider storage={{ load: () => Promise.reject(new Error('blocked')), save, onChange: () => () => {} }}>
        <RouterProvider router={createHashRouter(routes)} />
      </StoreProvider>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Your saved data could not be read')
    expect(save).not.toHaveBeenCalled()
  })

  it('brings an unknown address back to Overview', async () => {
    await start({}, '#/nothing/here')
    expect(section('Overview')).toHaveAttribute('aria-current', 'page')
  })
})
