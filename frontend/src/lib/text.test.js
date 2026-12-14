import { expect, it } from 'vitest'
import { describeGoal, parseNumber, plural } from './text.js'

it('reads numbers the way people type them', () => {
  expect(parseNumber('8')).toBe(8)
  expect(parseNumber(' 2.5 ')).toBe(2.5)
  expect(parseNumber('2,5')).toBe(2.5)
  expect(parseNumber('10,000')).toBe(10000)
  expect(parseNumber('10 000')).toBe(10000)
  expect(parseNumber('1,234,567.5')).toBe(1234567.5)
})

it('refuses what is not a usable number', () => {
  for (const text of ['', ' ', 'abc', '-3', '1.2.3', '1e99', 'Infinity']) expect(parseNumber(text)).toBe(null)
})

it('says what a goal asks for', () => {
  const goal = { period: 'day', unit: 'glasses', repeats: true }
  expect(describeGoal(goal, 8)).toBe('8 glasses a day')
  expect(describeGoal({ ...goal, unit: '', period: 'week' }, 3)).toBe('3 a week')
  expect(describeGoal({ ...goal, unit: '', period: 'week' }, 1)).toBe('once a week')
  expect(describeGoal({ ...goal, repeats: false }, 8)).toBe('8 glasses, one time')
  expect(describeGoal({ ...goal, unit: '', repeats: false }, 1)).toBe('one time')
  expect(plural(1, 'day')).toBe('1 day')
  expect(plural(1200, 'story', 'stories')).toBe('1,200 stories')
})
