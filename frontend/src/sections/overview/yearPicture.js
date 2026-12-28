import { monthName } from '../../lib/dates.js'

// The year table as an image, drawn from the same months and scores as the page.
// It names no goals and no person, so it can be shown to anyone.

const CELL = 16
const STEP = CELL + 4
const MONTH_GAP = 14
const EDGE = 44
const NAMES = 40
const TOP = 142 // where the first row of days starts
const SCALE = 2 // sharp on every screen

/** Where everything goes: one spot per day and per month name, always in a single row. */
export function layOut(months, layout) {
  const left = EDGE + NAMES
  const cells = []
  const names = []
  let right = left
  let x = left
  for (const { month, before, weeks, days } of months) {
    if (layout === 'collapsed') x = left + before * STEP
    names.push({ text: monthName(month), x })
    for (const { key, column, row } of days) {
      cells.push({ key, x: x + (column - 1) * STEP, y: TOP + (row - 1) * STEP })
    }
    right = x + weeks * STEP - (STEP - CELL)
    x += weeks * STEP + MONTH_GAP
  }
  return { cells, names, width: right + EDGE, height: TOP + 7 * STEP + EDGE - 4 }
}

/**
 * Draws the table in the colors of the mode the page is in, and gives back a PNG.
 * `levelOf` says how green a day is, 0 to 10, or null for a day that has not come
 * or was before the first goal.
 */
export async function drawYear({ title, sum, months, layout, weekdays, levelOf, demo }) {
  // Without this the first picture could come out in another font.
  await Promise.all([400, 600, 750].map((weight) => document.fonts?.load(`${weight} 16px "Onest Variable"`)))

  const styles = getComputedStyle(document.documentElement)
  const color = (name) => styles.getPropertyValue(`--${name}`).trim()
  const { cells, names, width, height } = layOut(months, layout)

  const canvas = document.createElement('canvas')
  canvas.width = width * SCALE
  canvas.height = height * SCALE
  const context = canvas.getContext('2d')
  context.scale(SCALE, SCALE)
  context.fillStyle = color('panel')
  context.fillRect(0, 0, width, height)

  const write = (text, x, y, { size = 14, weight = 400, ink = 'ink-2', align = 'left' } = {}) => {
    context.font = `${weight} ${size}px ${color('font')}`
    context.fillStyle = color(ink)
    context.textAlign = align
    context.fillText(text, x, y)
    return context.measureText(text).width
  }
  const square = (x, y, heat) => {
    context.fillStyle = color(`heat-${heat}`)
    context.beginPath()
    context.roundRect(x, y, CELL, CELL, 3)
    context.fill()
  }

  write(title, EDGE, 66, { size: 30, weight: 750, ink: 'ink' })
  write(sum, EDGE, 94)
  write(demo ? 'Just-Tracker · Demo' : 'Just-Tracker', width - EDGE, 62, { weight: 600, align: 'right' })

  // The scale of greens, from the right edge back.
  let x = width - EDGE
  x -= write('100%', x, 94, { size: 12, ink: 'ink-3', align: 'right' }) + 6
  for (const level of [10, 7, 4, 1, 0]) {
    x -= CELL
    square(x, 82, level)
    x -= 4
  }
  write('0%', x - 2, 94, { size: 12, ink: 'ink-3', align: 'right' })

  for (const name of names) write(name.text, name.x, TOP - 10, { size: 12 })
  for (const { row, name } of weekdays) {
    write(name, EDGE, TOP + (row - 1) * STEP + 12, { size: 12, ink: 'ink-3' })
  }
  for (const { key, x: left, y } of cells) square(left, y, levelOf(key) ?? 'off')

  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) throw new Error('The browser gave no picture back.')
  return blob
}
