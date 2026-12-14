import { Minus, Plus } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { formatNumber, parseNumber } from '../lib/text.js'
import './stepper.css'

/**
 * − [ 5 ] +   The number is the total for the goal's period and can be typed.
 * Enter or leaving the field saves it, Escape puts the old number back.
 */
export function GoalStepper({ label, amount, step, canLower, onStep, onTotal }) {
  // What is being typed, or null when the field is at rest.
  const [draft, setDraft] = useState(null)
  const field = useRef(null)
  const cancelled = useRef(false)
  const typing = draft !== null
  const text = draft ?? formatNumber(amount)

  useLayoutEffect(() => {
    if (typing) field.current.select()
  }, [typing])

  const finish = () => {
    const value = cancelled.current ? null : parseNumber(text)
    cancelled.current = false
    setDraft(null)
    if (value !== null && value !== amount) onTotal(value)
  }

  return (
    <div className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="icon-button"
        disabled={!canLower}
        onClick={() => onStep(-step)}
        aria-label={`Take away ${formatNumber(step)}`}
        title={canLower ? undefined : 'Nothing logged on this day'}
      >
        <Minus size={16} />
      </button>
      <input
        ref={field}
        className="stepper-input"
        inputMode="decimal"
        autoComplete="off"
        aria-label={`${label}, done so far`}
        value={text}
        style={{ width: `${Math.max(2, text.length) + 1.75}ch` }}
        onFocus={() => setDraft(String(amount))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === 'Escape') cancelled.current = true
          if (event.key === 'Escape' || event.key === 'Enter') event.currentTarget.blur()
        }}
      />
      <button
        type="button"
        className="icon-button"
        onClick={() => onStep(step)}
        aria-label={`Add ${formatNumber(step)}`}
      >
        <Plus size={16} />
      </button>
    </div>
  )
}
