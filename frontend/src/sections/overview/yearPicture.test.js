import { describe, expect, it } from 'vitest'
import { monthsFrom } from '../../lib/dates.js'
import { layOut } from './yearPicture.js'

describe('layOut', () => {
  // 2012 needs 54 week columns, the most there can be.
  it.each([
    ['split', 2026],
    ['collapsed', 2026],
    ['split', 2012],
    ['collapsed', 2012],
  ])('keeps every day apart and inside the picture, %s in %i', (layout, year) => {
    const { cells, names, width, height } = layOut(monthsFrom(year, 0), layout)
    expect(new Set(cells.map(({ x, y }) => `${x},${y}`)).size).toBe(year === 2012 ? 366 : 365)
    expect(names.map(({ text }) => text).join(' ')).toBe('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec')
    expect(Math.max(...cells.map(({ x }) => x + 16))).toBe(width - 44)
    expect(Math.max(...cells.map(({ y }) => y + 16))).toBeLessThan(height)
  })

  it('leaves room between months only when split', () => {
    const wide = layOut(monthsFrom(2026, 0), 'split').width
    expect(wide).toBeGreaterThan(layOut(monthsFrom(2026, 0), 'collapsed').width)
  })
})
