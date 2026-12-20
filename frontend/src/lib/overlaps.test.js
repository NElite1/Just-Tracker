import { describe, expect, it } from 'vitest'
import { createGoal } from '../data/model.js'
import { overlapsOf } from './overlaps.js'

const today = '2026-06-10' // a Wednesday
const at = (start, end = null, weekdays = null) => ({ start, end, weekdays })
const goal = (aim, times, fields) =>
  createGoal({ aim, period: 'day', number: 1, startsOn: '2026-06-01', times: [times].flat(), ...fields })
const hits = (mine, ...others) =>
  overlapsOf(mine, others, today).map(({ goal: { aim }, time, weekdays }) => [aim, time.start, weekdays.toSorted()])
const everyDay = [0, 1, 2, 3, 4, 5, 6]

describe('two goals at the same time', () => {
  const workout = goal('Workout', at('06:00', '07:00'))

  it('are found on the days they share', () => {
    expect(hits(workout, goal('Breakfast', at('06:30', '07:30')))).toEqual([['Breakfast', '06:30', everyDay]])
    const class_ = goal('Class', at('05:00', '09:00'), { weekdays: [1, 3] })
    expect(hits(workout, class_)).toEqual([['Class', '05:00', [1, 3]]])
    expect(hits(class_, goal('Other', at('05:00', '09:00'), { weekdays: [2] }))).toEqual([])
  })

  it('do not touch when one starts as the other ends, or when a finish is missing', () => {
    expect(hits(workout, goal('Breakfast', at('07:00', '07:30')))).toEqual([])
    expect(hits(workout, goal('Tea', at('06:30')), goal('Read', []))).toEqual([])
    expect(hits(goal('Tea', at('06:30')), workout)).toEqual([])
  })

  it('can meet past midnight', () => {
    const sleep = goal('Sleep', at('23:00', '06:30'))
    expect(hits(sleep, workout)).toEqual([['Workout', '06:00', everyDay]])
    expect(hits(workout, sleep)).toEqual([['Sleep', '23:00', everyDay]])
    const monday = goal('Monday run', at('06:00', '07:00'), { weekdays: [1] })
    expect(hits(sleep, monday)).toEqual([['Monday run', '06:00', [1]]])
  })

  it('follow the other time of a weekday', () => {
    const varied = goal('Gym', [at('18:00', '19:00'), at('06:00', '07:00', [6])])
    expect(hits(workout, varied)).toEqual([['Gym', '06:00', [6]]])
    expect(hits(varied, workout)).toEqual([['Workout', '06:00', [6]]])
  })

  it('compare one date with what repeats, and only from when both have started', () => {
    const exam = goal('Exam', at('06:30', '08:00'), { repeats: false, startsOn: '2026-06-25' })
    expect(hits(workout, exam)).toEqual([['Exam', '06:30', [4]]])
    expect(hits(exam, workout)).toEqual([['Workout', '06:00', [4]]])
    expect(hits(exam, goal('Exam 2', at('06:30', '08:00'), { repeats: false, startsOn: '2026-06-26' }))).toEqual([])
    expect(hits(exam, goal('Later', at('06:00', '07:00'), { startsOn: '2026-07-01' }))).toEqual([])
    expect(hits(workout, goal('Later', at('06:00', '07:00'), { startsOn: '2026-07-01' }))).toEqual([
      ['Later', '06:00', everyDay],
    ])
  })
})
