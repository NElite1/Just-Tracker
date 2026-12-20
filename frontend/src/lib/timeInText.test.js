import { describe, expect, it } from 'vitest'
import { readTime } from './timeInText.js'

const read = (text) => {
  const found = readTime(text)
  return found && [found.aim, found.start, found.end]
}

describe('a time written in the aim', () => {
  it.each([
    ['Street workout at 6 am', 'Street workout', '06:00', null],
    ['Street workout at 6am', 'Street workout', '06:00', null],
    ['Street workout 6:30', 'Street workout', '06:30', null],
    ['Street workout, 6 p.m.', 'Street workout', '18:00', null],
    ['Be at work at 18', 'Be at work', '18:00', null],
    ['Be at work AT 9:05 AM', 'Be at work', '09:05', null],
    ['6 am street workout', 'street workout', '06:00', null],
    ['Workout at 6 am in the park', 'Workout in the park', '06:00', null],
    ['Lunch at 12 pm', 'Lunch', '12:00', null],
    ['Sleep at 12 am', 'Sleep', '00:00', null],
    ['Read 20 pages at 22:00', 'Read 20 pages', '22:00', null],
    ['Workout 6-7 am', 'Workout', '06:00', '07:00'],
    ['Workout from 6 to 7', 'Workout', '06:00', '07:00'],
    ['Workout 06:00–07:15', 'Workout', '06:00', '07:15'],
    ['Workout from 6 am to 7 am', 'Workout', '06:00', '07:00'],
    ['Lunch 11 to 1 pm', 'Lunch', '11:00', '13:00'],
    ['Lunch 11 am to 1', 'Lunch', '11:00', '13:00'],
    ['Work from 9 to 5 pm', 'Work', '09:00', '17:00'],
    ['Work from 10 to 6', 'Work', '10:00', '18:00'],
    ['Sleep 23:00 to 7:00', 'Sleep', '23:00', '07:00'],
    ['Sleep 11 pm to 7 am', 'Sleep', '23:00', '07:00'],
  ])('%s', (text, aim, start, end) => {
    expect(read(text)).toEqual([aim, start, end])
  })

  it.each([
    'Read 20 pages',
    'Walk 8 to 10 km',
    'Walk 8-10 km',
    'Look at 5 houses',
    'Count down from 10',
    'Read from 6 to 7 chapters',
    'Run 1:30 hours',
    'Meet at 25:00',
    'Meet at 6:75',
    'Wake up at 13 pm',
    'Learn C3 amps',
    '6 am',
    'at 18',
    '',
  ])('leaves “%s” alone', (text) => {
    expect(read(text)).toBe(null)
  })
})
