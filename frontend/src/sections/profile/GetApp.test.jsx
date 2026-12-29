import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { version } from '../../../package.json'
import { isNative, system } from '../../shell/platform.js'
import { GetApp } from './GetApp.jsx'

vi.mock('../../shell/platform.js', () => ({ isNative: vi.fn(() => false), system: vi.fn(() => null) }))

const NEWEST = 'https://github.com/NElite1/Just-Tracker/releases/latest'

it('offers every app on the website, the one for this device first', () => {
  system.mockReturnValue('linux')
  render(<GetApp />)
  const links = screen.getAllByRole('link', { name: /^Download for/ })
  expect(links.map((link) => link.href)).toEqual([
    `${NEWEST}/download/Just-Tracker.deb`,
    `${NEWEST}/download/Just-Tracker.apk`,
    `${NEWEST}/download/Just-Tracker-Setup.exe`,
  ])
  expect(screen.getByText(/For this device/)).toHaveTextContent('Ubuntu, Debian and Mint')
})

it('says that the code is open, and links to it', () => {
  render(<GetApp />)
  expect(screen.getByRole('heading', { name: 'Just-Tracker is a totally legit app' })).toBeVisible()
  expect(screen.getByText(/open and accessible for everyone/)).toBeVisible()
  expect(screen.getByRole('link', { name: 'See the code' })).toHaveAttribute('href', 'https://github.com/NElite1/Just-Tracker')
})

it('shows its version inside an app instead of downloads', () => {
  isNative.mockReturnValue(true)
  system.mockReturnValue('android')
  render(<GetApp />)
  expect(screen.getByRole('heading', { name: 'About this app' })).toBeVisible()
  expect(screen.getByText(new RegExp(`version ${version} for Android`))).toBeVisible()
  expect(screen.queryByRole('link', { name: /^Download/ })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'See the newest version' })).toHaveAttribute('href', NEWEST)
})
