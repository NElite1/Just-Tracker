import { CircleAlert, Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { isKey } from '../../lib/dates.js'
import { describeGoal, parseNumber } from '../../lib/text.js'
import { Segmented } from '../../ui/Segmented.jsx'

const PERIOD_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

/**
 * Plans a new goal or changes an existing one. `locked` means progress has been
 * logged, so when the goal counts can no longer change.
 */
export function GoalForm({ goal, number, draft, today, locked, onSave, onStop, onDelete }) {
  const id = useId()
  const aimField = useRef(null)
  const numberField = useRef(null)
  const startField = useRef(null)

  const [aim, setAim] = useState(goal?.aim ?? draft?.aim ?? '')
  const [period, setPeriod] = useState(goal?.period ?? draft?.period ?? 'day')
  const [amount, setAmount] = useState(String(number ?? draft?.number ?? 1))
  const [unit, setUnit] = useState(goal?.unit ?? draft?.unit ?? '')
  const [details, setDetails] = useState(goal?.details ?? '')
  const [repeats, setRepeats] = useState(goal?.repeats ?? true)
  const [startsOn, setStartsOn] = useState(goal?.startsOn ?? today)
  const [errors, setErrors] = useState({})
  const [added, setAdded] = useState('')

  const value = parseNumber(amount)

  const submit = (event) => {
    event.preventDefault()
    const found = {}
    if (!aim.trim()) found.aim = 'Write what you want to do.'
    if (value === null) found.number = 'Write a number, for example 8 or 2.5.'
    else if (value === 0) found.number = 'The number must be more than 0.'
    if (!isKey(startsOn)) found.start = 'Pick the day this goal starts.'
    setErrors(found)
    setAdded('')
    if (found.aim) return aimField.current.focus()
    if (found.number) return numberField.current.focus()
    if (found.start) return startField.current.focus()

    onSave({ aim: aim.trim(), period, number: value, unit: unit.trim(), details: details.trim(), repeats, startsOn })
    if (goal) return
    // Ready for the next goal right away. Only the period stays, since people
    // plan a few goals of one kind in a row.
    setAdded(aim.trim())
    setAim('')
    setAmount('1')
    setUnit('')
    setDetails('')
    setRepeats(true)
    setStartsOn(today)
    aimField.current.focus()
  }

  return (
    <form className="goal-form" onSubmit={submit} noValidate aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{goal ? 'Change goal' : 'New goal'}</h2>

      <div className="field">
        <label className="field-label" htmlFor={`${id}-aim`}>
          Aim
        </label>
        <input
          ref={aimField}
          id={`${id}-aim`}
          className="input"
          value={aim}
          maxLength={120}
          autoComplete="off"
          // Asked for a new goal: the cursor is already in the first field.
          autoFocus={Boolean(draft)}
          placeholder="Drink water"
          aria-invalid={Boolean(errors.aim)}
          aria-describedby={errors.aim ? `${id}-aim-error` : undefined}
          onChange={(event) => setAim(event.target.value)}
        />
        <FieldError id={`${id}-aim-error`} text={errors.aim} />
      </div>

      <Segmented
        legend="Period"
        name="period"
        options={PERIOD_OPTIONS}
        value={period}
        onChange={setPeriod}
        disabled={locked}
      />

      <div className="field">
        <div className="number-row">
          <div className="field">
            <label className="field-label" htmlFor={`${id}-number`}>
              Number
            </label>
            <input
              ref={numberField}
              id={`${id}-number`}
              className="input"
              inputMode="decimal"
              autoComplete="off"
              value={amount}
              aria-invalid={Boolean(errors.number)}
              aria-describedby={errors.number ? `${id}-number-error` : `${id}-number-hint`}
              onChange={(event) => setAmount(event.target.value)}
              onFocus={(event) => event.target.select()}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`${id}-unit`}>
              Of what <span className="optional">(optional)</span>
            </label>
            <input
              id={`${id}-unit`}
              className="input"
              value={unit}
              maxLength={24}
              autoComplete="off"
              placeholder="glasses, pages, km"
              onChange={(event) => setUnit(event.target.value)}
            />
          </div>
        </div>
        <FieldError id={`${id}-number-error`} text={errors.number} />
        {!errors.number && (
          <p className="field-hint" id={`${id}-number-hint`}>
            {value
              ? `Reads as: ${describeGoal({ period, unit: unit.trim(), repeats }, value)}`
              : 'How many times, pages, hours…'}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field-label" htmlFor={`${id}-details`}>
          Details <span className="optional">(optional)</span>
        </label>
        <textarea
          id={`${id}-details`}
          className="input"
          value={details}
          maxLength={1000}
          rows={3}
          onChange={(event) => setDetails(event.target.value)}
        />
      </div>

      <div className="schedule">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-start`}>
            {repeats ? 'Starts on' : period === 'day' ? 'On' : `In the ${period} of`}
          </label>
          <input
            ref={startField}
            id={`${id}-start`}
            className="input"
            type="date"
            value={startsOn}
            disabled={locked}
            aria-invalid={Boolean(errors.start)}
            aria-describedby={errors.start ? `${id}-start-error` : undefined}
            onChange={(event) => setStartsOn(event.target.value)}
          />
        </div>
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            checked={repeats}
            disabled={locked}
            onChange={(event) => setRepeats(event.target.checked)}
          />
          {repeats ? `Repeat every ${period}` : `Only one ${period}`}
        </label>
        <FieldError id={`${id}-start-error`} text={errors.start} />
      </div>

      {locked && (
        <p className="field-hint">
          You have already logged progress here, so the period, start and repeat stay as they are. A new number counts
          from this {period} on, and every {period} before keeps its score.
        </p>
      )}

      <div className="button-row goal-form-save">
        <button type="submit" className="button button-main">
          {goal ? 'Save changes' : 'Add goal'}
        </button>
        {goal && (
          <Link className="button" to="/plan">
            Cancel
          </Link>
        )}
      </div>
      <p className="visually-hidden" role="status">
        {added && `Added ${added}`}
      </p>

      {goal && (
        <div className="goal-form-end">
          <button type="button" className="button button-quiet" onClick={onStop}>
            Stop this goal
          </button>
          <button type="button" className="button button-quiet button-danger" onClick={onDelete}>
            <Trash2 size={16} aria-hidden="true" />
            Delete
          </button>
        </div>
      )}
    </form>
  )
}

function FieldError({ id, text }) {
  if (!text) return null
  return (
    <p className="field-error" id={id}>
      <CircleAlert size={15} aria-hidden="true" />
      {text}
    </p>
  )
}
