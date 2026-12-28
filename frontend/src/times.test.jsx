// Goals with a start and a finish, as a user meets them: planned in the form,
// listed in order of time, and held against the clock.

import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGoal, emptyData } from './data/model.js'
import { createMemoryStorage } from './data/storage.js'
import { StoreProvider } from './data/StoreProvider.jsx'
import { routes } from './routes.jsx'

const today = '2026-06-10' // a Wednesday
const starts = (start, end = null, weekdays = null) => ({ start, end, weekdays })
const goal = (aim, times = [], fields) => ({
  ...createGoal({ aim, period: 'day', number: 1, startsOn: '2026-06-01', times, ...fields }),
  id: aim.toLowerCase().replaceAll(' ', '-'),
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 10, 12) })
  localStorage.setItem('just-tracker-welcome-done', 'true')
})
afterEach(() => vi.useRealTimers())

async function start(goals = [], hash = '#/', log = {}) {
  window.location.hash = hash
  const storage = createMemoryStorage({ ...emptyData(), goals, log })
  render(
    <StoreProvider storage={storage}>
      <RouterProvider router={createHashRouter(routes)} />
    </StoreProvider>,
  )
  await screen.findByRole('navigation', { name: 'Sections' })
  return { user: userEvent.setup(), storage }
}

const setTime = async (user, field, time) => {
  await user.clear(field)
  await user.type(field, time)
}
/** The links of a part of the page, the way a screen reader says them. */
const linksIn = (region) =>
  within(region)
    .getAllByRole('link')
    .map((link) => {
      const copy = link.cloneNode(true)
      copy.querySelectorAll('[aria-hidden]').forEach((part) => part.remove())
      return copy.textContent.trim()
    })
    .filter(Boolean)
const add = (user) => user.click(screen.getByRole('button', { name: 'Add goal' }))

describe('the order of goals', () => {
  const goals = [
    goal('Read'),
    goal('Cook', [starts('18:00', '19:00')]),
    goal('Tea'),
    goal('Workout', [starts('06:00', '07:00'), starts('20:00', null, [6])]),
    goal('Programming', [starts('09:00')], { weekdays: [6] }),
    goal('Dentist', [starts('15:00')], { repeats: false, startsOn: '2026-06-13' }),
    goal('Call', [starts('08:00')], { repeats: false, startsOn: '2026-06-13' }),
  ]

  it('follows the time on Overview, also on a done goal, with the rest at the bottom', async () => {
    const { user } = await start(goals, '#/', { [today]: { workout: 1 } })
    const aims = [...document.querySelectorAll('#goals-day .goal-aim')].map((link) => link.textContent)
    expect(aims).toEqual(['Workout', 'Cook', 'Read', 'Tea'])
    expect(screen.getByRole('link', { name: 'Workout' }).closest('li')).toHaveTextContent('06:00 to 07:00')
    const ahead = screen.getByRole('region', { name: 'Coming up' })
    const saturday = within(ahead).getByRole('heading', { name: /^Saturday/ }).closest('li')
    await user.click(within(saturday).getByRole('button', { name: /^7 goals/ }))
    const aimsAhead = [...saturday.querySelectorAll('.ahead-goal button')].map((button) => button.textContent.trim())
    expect(aimsAhead.map((text) => text.replace(/^.*(?=\d\d:\d\d to )/, ''))).toEqual([
      '08:00 Call One date',
      '09:00 Programming',
      '15:00 Dentist One date',
      '18:00 to 19:00 Cook',
      '20:00 Workout',
      'Any time Read',
      'Any time Tea',
    ])
  })

  it('follows it in the plan and on the week board, with every goal on each of its days', async () => {
    const { user } = await start(goals, '#/plan')
    const aimsOf = (name) =>
      [...screen.getByRole('region', { name }).querySelectorAll('.plan-item-aim')].map((aim) => aim.textContent)
    await screen.findByRole('region', { name: 'Daily' })
    expect(aimsOf('Daily')).toEqual(['Workout', 'Programming', 'Cook', 'Read', 'Tea'])
    expect(aimsOf('On a date')).toEqual(['Call', 'Dentist'])
    expect(screen.getByText('once a day, 06:00 to 07:00, every Saturday at 20:00')).toBeVisible()

    await user.click(screen.getByRole('radio', { name: 'Week board' }))
    const board = await screen.findByRole('region', { name: 'Your week' })
    const friday = within(board).getByRole('heading', { name: 'Friday' }).closest('li')
    expect(linksIn(friday)).toEqual(['06:00 to 07:00 Workout', '18:00 to 19:00 Cook', 'Read', 'Tea'])
    const saturday = within(board).getByRole('heading', { name: 'Saturday' }).closest('li')
    expect(linksIn(saturday)).toEqual(['09:00 Programming', '18:00 to 19:00 Cook', '20:00 Workout', 'Read', 'Tea'])
  })
})

describe('against the clock', () => {
  it('says what is on now, what is next and what has passed, and moves on with the time', async () => {
    const goals = [
      goal('Workout', [starts('06:00', '07:00')]),
      goal('Lunch', [starts('12:00', '13:00')]),
      goal('Work', [starts('10:00', '11:00')]),
      goal('Cook', [starts('18:00')]),
      goal('Walk', [starts('19:00')]),
      goal('Read'),
    ]
    await start(goals, '#/', { [today]: { work: 1 } })
    const marks = () =>
      Object.fromEntries(
        [...document.querySelectorAll('#goals-day .goal-row')].map((row) => [
          row.querySelector('.goal-aim').textContent,
          row.querySelector('.time-mark')?.textContent,
        ]),
      )
    expect(marks()).toEqual({ Workout: 'Time passed', Lunch: 'Now', Cook: 'Next' })

    vi.setSystemTime(new Date(2026, 5, 10, 18, 30))
    act(() => window.dispatchEvent(new Event('focus')))
    expect(marks()).toEqual({ Workout: 'Time passed', Lunch: 'Time passed', Cook: 'Time passed', Walk: 'Next' })
  })

  it('says nothing of the kind about another day', async () => {
    await start([goal('Workout', [starts('06:00', '07:00')])], '#/?day=2026-06-09')
    expect(screen.getByRole('link', { name: 'Workout' }).closest('li')).toHaveTextContent('06:00 to 07:00')
    expect(document.querySelector('.time-mark')).toBe(null)
  })
})

describe('planning a time', () => {
  it('takes a start, a finish, and another time on some days', async () => {
    const { user, storage } = await start([], '#/plan')
    await user.type(await screen.findByLabelText('Aim'), 'Street workout')
    expect(screen.queryByRole('button', { name: 'Another time on some days' })).toBeNull()
    await setTime(user, screen.getByLabelText(/Start at/), '06:00')
    await setTime(user, screen.getByLabelText(/Finish at/), '07:00')

    await user.click(screen.getByRole('button', { name: 'Another time on some days' }))
    const other = within(screen.getByRole('group', { name: 'Another time' }))
    await add(user)
    expect(other.getByRole('checkbox', { name: 'Monday' })).toHaveFocus()
    expect(other.getByRole('checkbox', { name: 'Monday' })).toHaveAccessibleDescription('Pick at least one day.')
    await user.click(other.getByRole('checkbox', { name: 'Saturday' }))
    await add(user)
    expect(other.getByLabelText(/Start at/)).toHaveFocus()
    expect(other.getByLabelText(/Start at/)).toHaveAccessibleDescription('Pick when it starts.')
    await setTime(user, other.getByLabelText(/Start at/), '09:00')
    await add(user)
    expect(storage.peek().goals[0].times).toEqual([starts('06:00', '07:00'), starts('09:00', null, [6])])
    expect(screen.queryByRole('group', { name: 'Another time' })).toBeNull()
  })

  it('offers each day once, and drops the other times with the days they are for', async () => {
    const { user, storage } = await start(
      [goal('Workout', [starts('06:00'), starts('09:00', null, [6]), starts('08:00', null, [0])])],
      '#/plan/workout',
    )
    const [saturday, sunday] = await screen.findAllByRole('group', { name: 'Another time' })
    expect(within(saturday).getByRole('checkbox', { name: 'Saturday' })).toBeChecked()
    expect(within(saturday).getByRole('checkbox', { name: 'Sunday' })).toBeDisabled()
    expect(within(sunday).getByRole('checkbox', { name: 'Sunday' })).toBeChecked()
    await user.click(within(sunday).getByRole('button', { name: 'Remove this time' }))
    expect(within(saturday).getByRole('checkbox', { name: 'Sunday' })).toBeEnabled()

    await user.click(screen.getByRole('radio', { name: 'One date' }))
    expect(screen.queryByRole('group', { name: 'Another time' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Today' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(storage.peek().goals[0]).toMatchObject({ repeats: false, times: [starts('06:00')] })
  })

  it('lets a night run into the next day, and asks for a start and a real finish', async () => {
    const { user, storage } = await start([], '#/plan')
    await user.type(await screen.findByLabelText('Aim'), 'Sleep')
    const [from, until] = [screen.getByLabelText(/Start at/), screen.getByLabelText(/Finish at/)]
    await setTime(user, until, '07:00')
    await add(user)
    expect(from).toHaveFocus()
    expect(from).toHaveAccessibleDescription('Pick when it starts.')
    await setTime(user, from, '07:00')
    await add(user)
    expect(until).toHaveAccessibleDescription('Pick a finish after the start.')
    await setTime(user, from, '23:00')
    await add(user)
    expect(storage.peek().goals[0].times).toEqual([starts('23:00', '07:00')])

    await user.click(within(screen.getByRole('main')).getByRole('link', { name: /Sleep/ }))
    expect(await screen.findByText(/^Finishes at 07:00 the next day, .+ later\.$/)).toBeVisible()
  })

  it('says which goals run at the same time, and saves all the same', async () => {
    const goals = [
      goal('Breakfast', [starts('06:30', '07:30')], { weekdays: [1, 3] }),
      { ...goal('Old habit', [starts('06:00', '07:00')]), stoppedOn: '2026-06-09' },
    ]
    const { user, storage } = await start(goals, '#/plan')
    await user.type(await screen.findByLabelText('Aim'), 'Workout')
    await setTime(user, screen.getByLabelText(/Start at/), '06:00')
    expect(screen.queryByText(/Overlaps/)).toBeNull()
    await setTime(user, screen.getByLabelText(/Finish at/), '07:00')
    expect(screen.getByText('Overlaps with “Breakfast”, 06:30 to 07:30, every Mon and Wed.')).toBeVisible()
    expect(screen.queryByText(/Old habit”/)).toBeNull()
    await add(user)
    expect(storage.peek().goals).toHaveLength(3)
  })

  it('goes along when a goal is started again', async () => {
    const times = [starts('06:00', '07:00'), starts('09:00', null, [6])]
    const { user, storage } = await start([{ ...goal('Workout', times), stoppedOn: '2026-06-09' }], '#/plan/workout')
    await user.click(await screen.findByRole('button', { name: 'Start again' }))
    expect(storage.peek().goals[1]).toMatchObject({ times, stoppedOn: null })
  })
})

describe('a time written in the aim', () => {
  it('moves to the fields on leaving the aim, and Undo leaves the words alone for good', async () => {
    const { user, storage } = await start([], '#/plan')
    const aim = await screen.findByLabelText('Aim')
    await user.type(aim, 'Workout from 6 to 7')
    expect(aim).toHaveAccessibleDescription('Reads as: Workout, 06:00 to 07:00')
    await user.tab()
    expect(aim).toHaveValue('Workout')
    expect(screen.getByLabelText(/Start at/)).toHaveValue('06:00')
    expect(screen.getByLabelText(/Finish at/)).toHaveValue('07:00')

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(aim).toHaveValue('Workout from 6 to 7')
    expect(aim).toHaveFocus()
    expect(screen.getByLabelText(/Start at/)).toHaveValue('')
    await user.tab()
    await add(user)
    expect(storage.peek().goals[0]).toMatchObject({ aim: 'Workout from 6 to 7', times: [] })
  })

  it('is taken when the goal is saved from inside the aim', async () => {
    const { user, storage } = await start([], '#/plan')
    await user.type(await screen.findByLabelText('Aim'), 'Street workout at 6 am{Enter}')
    expect(storage.peek().goals[0]).toMatchObject({ aim: 'Street workout', times: [starts('06:00')] })
    expect(screen.getByLabelText('Aim')).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    // The next goal starts fresh.
    await user.type(screen.getByLabelText('Aim'), 'Read at 22:00')
    await add(user)
    expect(storage.peek().goals[1]).toMatchObject({ aim: 'Read', times: [starts('22:00')] })
  })

  it('stays in the words of a goal that already has that name, until it is written again', async () => {
    const { user, storage } = await start([{ ...goal('Read at 22:00'), id: 'read' }], '#/plan/read')
    await user.type(await screen.findByLabelText(/Of what/), 'pages')
    await user.click(screen.getByLabelText('Aim'))
    await user.tab()
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(storage.peek().goals[0]).toMatchObject({ aim: 'Read at 22:00', unit: 'pages', times: [] })

    await user.click(within(screen.getByRole('main')).getByRole('link', { name: /Read at 22:00/ }))
    const aim = await screen.findByLabelText('Aim')
    await user.clear(aim)
    await user.type(aim, 'Read at 21:00{Enter}')
    expect(storage.peek().goals[0]).toMatchObject({ aim: 'Read', times: [starts('21:00')] })
  })

  it('stays in the words of a goal without hours, or when a time is already set', async () => {
    const { user, storage } = await start([], '#/plan')
    const aim = await screen.findByLabelText('Aim')
    await user.type(aim, 'Meet friends at 6 pm')
    await user.click(screen.getByRole('radio', { name: 'Week' }))
    expect(aim).toHaveValue('Meet friends at 6 pm')
    await add(user)
    expect(storage.peek().goals[0]).toMatchObject({ aim: 'Meet friends at 6 pm', period: 'week', times: [] })

    await user.click(screen.getByRole('radio', { name: 'Day' }))
    await setTime(user, screen.getByLabelText(/Start at/), '17:00')
    await user.type(aim, 'Leave for the 18:00 train')
    await add(user)
    expect(storage.peek().goals[1]).toMatchObject({ aim: 'Leave for the 18:00 train', times: [starts('17:00')] })
  })
})
