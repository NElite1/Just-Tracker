import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addDays,
  ageOn,
  datesOfRange,
  formatShort,
  fromKey,
  isKey,
  lastTwelveMonths,
  monthGrid,
  monthLong,
  monthsFrom,
  nameOfRange,
  placeIn,
  rangeOf,
  toKey,
  todayKey,
} from './dates.js'

describe('keys', () => {
  it('refuses days that do not exist', () => {
    expect(isKey('2026-12-14')).toBe(true)
    expect(isKey('2024-02-29')).toBe(true)
    expect(isKey('2026-02-29')).toBe(false)
    expect(isKey('2026-13-01')).toBe(false)
    expect(isKey('2026-1-1')).toBe(false)
    expect(isKey(null)).toBe(false)
  })

  it('steps over month, year and leap day edges', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-01-01', -365)).toBe('2025-01-01')
  })
})

describe.each(['America/Los_Angeles', 'Pacific/Kiritimati', 'Asia/Dushanbe', 'Europe/London', 'America/Sao_Paulo'])(
  'in %s',
  (zone) => {
    const before = process.env.TZ
    afterEach(() => {
      process.env.TZ = before
      vi.useRealTimers()
    })

    it('keeps every day of two years in order, clock changes included', () => {
      process.env.TZ = zone
      let day = '2025-01-01'
      const seen = new Set()
      while (day < '2027-01-01') {
        expect(toKey(fromKey(day))).toBe(day)
        seen.add(day)
        day = addDays(day, 1)
      }
      expect(seen.size).toBe(730)
    })

    it('takes today from the local clock', () => {
      process.env.TZ = zone
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 11, 14, 23, 59))
      expect(todayKey()).toBe('2026-12-14')
      vi.setSystemTime(new Date(2026, 11, 15, 0, 1))
      expect(todayKey()).toBe('2026-12-15')
    })
  },
)

describe('rangeOf', () => {
  it('finds the week around a day, from Monday or from Sunday', () => {
    expect(rangeOf('week', '2026-12-14')).toEqual({ start: '2026-12-14', end: '2026-12-20' })
    expect(rangeOf('week', '2026-12-13')).toEqual({ start: '2026-12-07', end: '2026-12-13' })
    expect(rangeOf('week', '2026-12-13', 'sunday')).toEqual({ start: '2026-12-13', end: '2026-12-19' })
  })

  it('lets a week cross into the next year', () => {
    expect(rangeOf('week', '2027-01-01')).toEqual({ start: '2026-12-28', end: '2027-01-03' })
  })

  it('finds months and years', () => {
    expect(rangeOf('month', '2024-02-10')).toEqual({ start: '2024-02-01', end: '2024-02-29' })
    expect(rangeOf('month', '2026-12-31')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(rangeOf('year', '2026-06-06')).toEqual({ start: '2026-01-01', end: '2026-12-31' })
    expect(rangeOf('day', '2026-06-06')).toEqual({ start: '2026-06-06', end: '2026-06-06' })
  })
})

describe('monthGrid', () => {
  it('puts weeks in columns and weekdays in rows', () => {
    const december = monthGrid(2026, 11)
    expect(december.weeks).toBe(5)
    expect(december.days).toHaveLength(31)
    // 1 December 2026 is a Tuesday, the 14th a Monday.
    expect(december.days[0]).toEqual({ key: '2026-12-01', column: 1, row: 2 })
    expect(december.days[13]).toEqual({ key: '2026-12-14', column: 3, row: 1 })
  })

  it('follows the first day of the week', () => {
    expect(monthGrid(2026, 11, 'sunday').days[0]).toEqual({ key: '2026-12-01', column: 1, row: 3 })
  })
})

describe('formatShort', () => {
  it('has one form on both sides of New Year', () => {
    expect(formatShort('2026-12-30')).toBe('30 Dec')
    expect(formatShort('2027-01-01')).toBe('1 Jan')
    expect(formatShort('2026-09-05')).toBe('5 Sep')
  })
})

describe('monthsFrom', () => {
  // 2012 starts on a Sunday and has a leap day, so its weeks from Monday need 54 columns.
  it.each([
    [2026, 0, 'monday', 53],
    [2026, 0, 'sunday', 53],
    [2024, 0, 'monday', 53],
    [2012, 0, 'monday', 54],
    [2026, 1, 'monday', 53],
  ])('gives every day from month %i-%i its own place, week starting on %s', (year, month, weekStart, columns) => {
    const months = monthsFrom(year, month, weekStart)
    const days = months.flatMap(({ before, days: own }) =>
      own.map(({ key, column, row }) => ({ key, place: (before + column - 1) * 7 + row })),
    )
    // One after another without a gap, so no two days can share a cell.
    days.forEach(({ key, place }, index) => {
      expect(key).toBe(addDays(days[0].key, index))
      expect(place).toBe(days[0].place + index)
    })
    expect(days.at(-1).key).toBe(addDays(toKey(new Date(year + 1, month, 1)), -1))
    expect(months[11].before + months[11].weeks).toBe(columns)
  })

  it('crosses New Year', () => {
    const months = monthsFrom(2026, 1)
    expect(months[0]).toMatchObject({ year: 2026, month: 1, before: 0 })
    expect(months[11]).toMatchObject({ year: 2027, month: 0 })
  })
})

describe('lastTwelveMonths', () => {
  it('is this month and the eleven before it', () => {
    expect(lastTwelveMonths('2027-01-01')).toEqual({ start: '2026-02-01', end: '2027-01-31' })
    expect(lastTwelveMonths('2026-12-28')).toEqual({ start: '2026-01-01', end: '2026-12-31' })
    expect(lastTwelveMonths('2028-02-29')).toEqual({ start: '2027-03-01', end: '2028-02-29' })
  })
})

describe('words', () => {
  const today = '2026-12-14'
  const name = (period, day) => nameOfRange(period, rangeOf(period, day), today)

  it('names periods the way people do', () => {
    expect(name('day', '2026-12-14')).toBe('Today')
    expect(name('day', '2026-12-13')).toBe('Yesterday')
    expect(name('day', '2026-12-02')).toMatch(/^Wednesday,? 2 December$/)
    expect(name('day', '2025-12-02')).toMatch(/^Tuesday,? 2 December 2025$/)
    expect(name('week', '2026-12-16')).toBe('This week')
    expect(name('week', '2026-12-10')).toBe('Week of 7 December')
    expect(name('month', '2026-12-01')).toBe('This month')
    expect(name('month', '2026-11-30')).toBe('November 2026')
    expect(name('year', '2026-01-01')).toBe('This year')
    expect(name('year', '2025-01-01')).toBe('2025')
  })

  it('says which dates a period covers', () => {
    const dates = (period, day, weekStart) => datesOfRange(period, rangeOf(period, day, weekStart))
    expect(dates('day', today)).toMatch(/^Monday,? 14 December$/)
    expect(dates('week', today)).toBe('14 to 20 December')
    expect(dates('week', '2026-12-30')).toBe('28 December to 3 January')
    expect(dates('month', today)).toBe('December')
    expect(dates('year', today)).toBe('2026')
  })

  it('says how far into a running period today is, its last day included', () => {
    const place = (period, day) => placeIn(rangeOf(period, day), today)
    expect(place('week', today)).toEqual({ day: 1, days: 7, share: 1 / 7 })
    expect(place('month', today)).toEqual({ day: 14, days: 31, share: 14 / 31 })
    expect(placeIn(rangeOf('week', '2026-12-20'), '2026-12-20').share).toBe(1)
    // The clock change in March makes one day an hour shorter.
    expect(placeIn(rangeOf('year', '2026-12-31'), '2026-12-31')).toEqual({ day: 365, days: 365, share: 1 })
  })

  it('has no place in a single day, or in a period that is over or still ahead', () => {
    expect(placeIn(rangeOf('day', today), today)).toBe(null)
    expect(placeIn(rangeOf('week', '2026-12-01'), today)).toBe(null)
    expect(placeIn(rangeOf('month', '2027-01-01'), today)).toBe(null)
  })

  it('names a month from a day or from its own key', () => {
    expect(monthLong('2026-12-14')).toBe('December')
    expect(monthLong('2026-02')).toBe('February')
  })

  it('counts age by birthday', () => {
    expect(ageOn('2005-12-14', today)).toBe(21)
    expect(ageOn('2005-12-15', today)).toBe(20)
    expect(ageOn('2027-01-01', today)).toBe(null)
    expect(ageOn(null, today)).toBe(null)
  })
})
