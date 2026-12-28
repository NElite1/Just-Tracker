// "Coming up" on Overview, as a user meets it, around New Year.

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createGoal, emptyData } from './data/model.js'
import { createMemoryStorage } from './data/storage.js'
import { StoreProvider } from './data/StoreProvider.jsx'
import { routes } from './routes.jsx'

const goal = (aim, fields) => ({
  ...createGoal({ aim, period: 'day', number: 1, startsOn: '2026-12-01', ...fields }),
  id: aim.toLowerCase().replaceAll(' ', '-'),
})
const workout = goal('Home Workout', {
  weekdays: [1, 2, 3, 4, 5, 6],
  times: [{ start: '23:00', end: '00:00', weekdays: null }],
  details: 'Mat is under the bed',
})
const book = goal('Start the book', { repeats: false, startsOn: '2026-12-29' })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 28, 12) }) // a Monday
  localStorage.setItem('just-tracker-welcome-done', 'true')
})
afterEach(() => vi.useRealTimers())

async function start(goals) {
  window.location.hash = '#/'
  const view = render(
    <StoreProvider storage={createMemoryStorage({ ...emptyData(), goals })}>
      <RouterProvider router={createHashRouter(routes)} />
    </StoreProvider>,
  )
  const region = await screen.findByRole('region', { name: 'Coming up' })
  const tiles = () => [...region.querySelectorAll('.ahead-tile')].map((tile) => [...tile.children].map((part) => part.textContent).join(' '))
  return { user: userEvent.setup(), ahead: within(region), tiles, ...view }
}

it('shows three days, then the whole week in the same form, and remembers it', async () => {
  const { user, ahead, tiles, unmount } = await start([workout])
  expect(tiles()).toEqual(['Tomorrow 29 Dec', 'Wed 30 Dec', 'Thu 31 Dec'])

  const more = ahead.getByRole('button', { name: 'Show 3 more days' })
  expect(more).toHaveAttribute('aria-expanded', 'false')
  await user.click(more)
  const week = ['Tomorrow 29 Dec', 'Wed 30 Dec', 'Thu 31 Dec', 'Fri 1 Jan', 'Sat 2 Jan', 'Mon 4 Jan']
  expect(tiles()).toEqual(week)
  expect(ahead.getByRole('button', { name: 'Show fewer days' })).toHaveFocus()

  unmount()
  const again = await start([workout])
  expect(again.tiles()).toEqual(week)
  await again.user.click(again.ahead.getByRole('button', { name: 'Show fewer days' }))
  expect(again.tiles()).toHaveLength(3)
})

it('shows four days at once, without a button for the last', async () => {
  const { ahead, tiles } = await start([{ ...workout, weekdays: [2, 3, 4, 5] }])
  expect(tiles()).toHaveLength(4)
  expect(ahead.queryByRole('button', { name: /^Show/ })).toBeNull()
})

it('opens a goal in place, with its days, its notes and the way to edit it', async () => {
  const { user, ahead } = await start([workout, book])
  const [first] = ahead.getAllByRole('button', { name: '23:00 to 00:00 Home Workout' })
  const [notes] = ahead.getAllByText('Mat is under the bed')
  expect(notes).not.toBeVisible()

  await user.click(first)
  expect(first).toHaveAttribute('aria-expanded', 'true')
  expect(notes).toBeVisible()
  expect(ahead.getAllByText('every Mon, Tue, Wed, Thu, Fri and Sat')[0]).toBeVisible()
  await user.click(first)
  expect(notes).not.toBeVisible()

  await user.click(ahead.getByRole('button', { name: 'Any time Start the book One date' }))
  await user.click(ahead.getByRole('link', { name: 'Edit goal “Start the book”' }))
  expect(await screen.findByLabelText('Aim')).toHaveValue('Start the book')
})

it('shows the goals for every day too, and folds a later day that has many', async () => {
  const daily = ['Pray', 'German Unit', 'Shave'].map((aim) => goal(aim))
  const { user, ahead, tiles } = await start([workout, ...daily])
  expect(tiles()).toEqual(['Tomorrow 29 Dec', 'Wed 30 Dec', 'Thu 31 Dec'])

  const [tomorrow, wednesday] = ahead.getAllByRole('button', { name: /^4 goals/ })
  expect(tomorrow).toHaveAttribute('aria-expanded', 'true')
  expect(ahead.getAllByRole('button', { name: /German Unit$/ })).toHaveLength(1)

  expect(wednesday).toHaveAccessibleName('4 goals Home Workout, Pray, German Unit, Shave')
  await user.click(wednesday)
  expect(wednesday).toHaveAttribute('aria-expanded', 'true')
  expect(ahead.getAllByRole('button', { name: /German Unit$/ })).toHaveLength(2)

  // Sunday has no workout, and still its three others.
  await user.click(ahead.getByRole('button', { name: 'Show 4 more days' }))
  const sunday = within(ahead.getByRole('heading', { name: /^Sunday/ }).closest('li'))
  expect(sunday.getAllByRole('button')).toHaveLength(3)
})
