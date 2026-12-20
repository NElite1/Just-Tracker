// An invented person's data, shown when the app is opened with ?demo in the
// address. It is never saved, so it can't mix with real data.

import { addDays, rangeOf, toKey, fromKey } from '../lib/dates.js'
import { emptyData } from './model.js'

/** The same "random" numbers every time, so the demo always looks the same. */
function createDice(seed) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const at = (start, end = null, weekdays = null) => ({ start, end, weekdays })

const monthsBack = (today, count) => {
  const date = fromKey(today)
  return toKey(new Date(date.getFullYear(), date.getMonth() - count, 1))
}

export function createDemoData(today) {
  const start = monthsBack(today, 20)
  const goal = (id, aim, period, value, unit, extra = {}) => ({
    id,
    aim,
    period,
    numbers: [{ from: extra.startsOn ?? start, value }],
    unit,
    details: '',
    repeats: true,
    weekdays: null,
    times: [],
    startsOn: start,
    movedFrom: null,
    stoppedOn: null,
    ...extra,
  })

  const goals = [
    goal('water', 'Drink water', 'day', 8, 'glasses'),
    goal('read', 'Read', 'day', 20, 'pages', { details: 'Any book, before bed', times: [at('22:00', '22:30')] }),
    goal('walk', 'Walk', 'day', 8000, 'steps'),
    goal('english', 'Learn new words', 'day', 10, 'words', { times: [at('07:30')], startsOn: monthsBack(today, 14) }),
    goal('sugar', 'No sugar', 'day', 1, '', { startsOn: monthsBack(today, 9) }),
    goal('code', 'Work on my own project', 'day', 2, 'hours', {
      details: 'Phone in another room',
      times: [at('19:00', '21:00'), at('10:00', '12:00', [0, 6])],
      startsOn: monthsBack(today, 6),
    }),
    goal('gym', 'Gym', 'week', 3, 'times'),
    goal('parents', 'Call my parents', 'week', 2, 'times'),
    goal('dinner', 'Family dinner without phones', 'week', 2, 'times', { startsOn: monthsBack(today, 8) }),
    goal('books', 'Finish a book', 'month', 2, 'books'),
    goal('save', 'Put money aside', 'month', 300, 'dollars'),
    goal('run', 'Run', 'year', 500, 'km', { details: 'Slow is fine' }),
    goal('projects', 'Finish projects', 'year', 4, 'projects'),
    goal('trip', 'Take my parents on a trip', 'month', 1, '', { repeats: false, startsOn: monthsBack(today, 4) }),
    goal('business', 'Business plan', 'day', 1, 'hour', { weekdays: [2], times: [at('18:00', '19:00')], startsOn: monthsBack(today, 3) }),
    goal('social', 'Post on social media', 'day', 1, '', { weekdays: [3], times: [at('12:30')], startsOn: monthsBack(today, 3) }),
    goal('weekend', 'Long walk in nature', 'day', 1, '', {
      weekdays: [0, 6],
      times: [at('15:00', '17:00')],
      startsOn: monthsBack(today, 3),
    }),
    goal('book', 'Start the AI-coding book', 'day', 1, '', { repeats: false, startsOn: addDays(today, 1) }),
    goal('dentist', 'Book the dentist', 'day', 1, '', { repeats: false, startsOn: addDays(today, -2) }),
  ]

  const dice = createDice(24)
  const log = {}
  const add = (day, id, amount) => {
    if (amount > 0) log[day] = { ...log[day], [id]: amount }
  }
  const daily = goals.filter((item) => item.period === 'day')

  // A bad patch of two weeks, so the year is not suspiciously perfect.
  const slumpStart = monthsBack(today, 5)
  const slumpEnd = addDays(slumpStart, 13)

  let index = 0
  for (let day = start; day < today; day = addDays(day, 1)) {
    const weekday = fromKey(day).getDay()
    const weekend = weekday === 0 || weekday === 6
    const inSlump = day >= slumpStart && day <= slumpEnd
    const habit = Math.min(0.9, 0.42 + index / 900)
    const energy = inSlump ? dice() * 0.35 : habit + (dice() - 0.5) * 0.7 - (weekend ? 0.12 : 0)
    index += 1

    if (energy > 0.12) {
      for (const item of daily) {
        if (item.startsOn > day || !item.repeats || (item.weekdays && !item.weekdays.includes(weekday))) continue
        const roll = dice()
        const { value } = item.numbers[0]
        if (roll < energy) add(day, item.id, value)
        else if (roll < energy + 0.22 && value > 1) add(day, item.id, Math.max(1, Math.round(value * dice())))
      }
    }
    if (!inSlump && [1, 3, 5].includes(weekday) && dice() < habit + 0.08) add(day, 'gym', 1)
    if (!inSlump && [2, 6].includes(weekday) && dice() < 0.82) add(day, 'parents', 1)
    if (day >= monthsBack(today, 8) && [3, 0].includes(weekday) && dice() < 0.74) add(day, 'dinner', 1)
    if (weekday === 0 && dice() < 0.46) add(day, 'books', 1)
    if (fromKey(day).getDate() === 5) add(day, 'save', dice() < 0.8 ? 300 : 180)
    if (!inSlump && [2, 4, 0].includes(weekday) && dice() < 0.62) add(day, 'run', 2 + Math.round(dice() * 5))
    if (index % 137 === 0) add(day, 'projects', 1)
  }
  add(addDays(monthsBack(today, 4), 17), 'trip', 1)

  // Today is under way: some goals done, some started, one untouched.
  add(today, 'water', 5)
  add(today, 'read', 20)
  add(today, 'walk', 8000)
  add(today, 'english', 10)
  add(today, 'code', 1)
  const week = rangeOf('week', today)
  if (week.start < today) add(week.start, 'gym', 1)

  const data = emptyData()
  return {
    ...data,
    profile: {
      ...data.profile,
      name: 'Alex Example',
      birthdate: '2003-04-18',
      bio: 'An invented person, here to show what Just-Tracker looks like after a year and a half of use.',
    },
    goals,
    log,
    stories: [
      {
        id: 'story-trip',
        date: addDays(monthsBack(today, 4), 17),
        title: 'Three days in the mountains with my parents',
        text: 'I had promised this trip for two years. We drove up on Friday, walked slowly, and ate too much.\n\nMy father told stories I had never heard before. I should have done this much earlier.',
        photoIds: [],
        goal: { id: 'trip', aim: 'Take my parents on a trip', start: monthsBack(today, 4) },
      },
      {
        id: 'story-run',
        date: addDays(monthsBack(today, 2), 8),
        title: 'First 10 km without stopping',
        text: 'In January I could not run for five minutes. It took nine months of slow runs, mostly in bad weather.',
        photoIds: [],
        goal: null,
      },
      {
        id: 'story-project',
        date: addDays(monthsBack(today, 1), 11),
        title: 'My first app is online',
        text: 'Small, a bit ugly, but finished. Eleven people use it and I know four of them.',
        photoIds: [],
        goal: null,
      },
    ],
  }
}
