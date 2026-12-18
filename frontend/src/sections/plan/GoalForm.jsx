import { CalendarArrowUp, Trash2, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { isOneDate } from '../../data/model.js'
import { addDays, formatDate, isKey } from '../../lib/dates.js'
import { canMove } from '../../lib/progress.js'
import { describeGoal, parseNumber } from '../../lib/text.js'
import { useDevice } from '../../reminders/useDevice.js'
import { FieldError } from '../../ui/FieldError.jsx'
import { Segmented } from '../../ui/Segmented.jsx'
import { WeekdayPicks } from '../../ui/WeekdayPicks.jsx'

const PERIOD_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

const DAY_OPTIONS = [
  { value: 'every', label: 'Every day' },
  { value: 'weekdays', label: 'Some days' },
  { value: 'date', label: 'One date' },
]

/**
 * Plans a new goal or changes an existing one. `locked` means progress has been
 * logged, so when the goal counts can no longer change. An aim set for one date
 * is also fixed once that day has come: from then on it can only be moved, once.
 * `stays`: the form is still in view after a goal was added.
 */
export function GoalForm({
  goal,
  number,
  draft,
  today,
  weekStart,
  closeTo = '/plan',
  locked,
  stays,
  onSave,
  onMove,
  onStop,
  onDelete,
}) {
  const id = useId()
  const aimField = useRef(null)
  const numberField = useRef(null)
  const startField = useRef(null)
  const daysField = useRef(null)

  const [aim, setAim] = useState(goal?.aim ?? draft?.aim ?? '')
  const [period, setPeriod] = useState(goal?.period ?? draft?.period ?? 'day')
  const [amount, setAmount] = useState(String(number ?? draft?.number ?? 1))
  const [unit, setUnit] = useState(goal?.unit ?? draft?.unit ?? '')
  const [details, setDetails] = useState(goal?.details ?? '')
  const [repeats, setRepeats] = useState(goal?.repeats ?? draft?.repeats ?? true)
  const [someDays, setSomeDays] = useState(Boolean(goal?.weekdays ?? draft?.weekdays))
  const [picked, setPicked] = useState(goal?.weekdays ?? draft?.weekdays ?? [])
  const [startsOn, setStartsOn] = useState(goal?.startsOn ?? draft?.startsOn ?? today)
  const [remindAt, setRemindAt] = useState(goal?.remindAt ?? '')
  const notifies = useDevice()?.on
  const [errors, setErrors] = useState({})
  const [added, setAdded] = useState('')

  const value = parseNumber(amount)
  const isDay = period === 'day'
  const dayMode = !repeats ? 'date' : someDays ? 'weekdays' : 'every'
  const weekdays = isDay && dayMode === 'weekdays' ? picked : null
  const dateHasCome = Boolean(goal) && isOneDate(goal) && goal.startsOn <= today
  const fixed = locked || dateHasCome

  const pickDayMode = (mode) => {
    setRepeats(mode !== 'date')
    setSomeDays(mode === 'weekdays')
  }

  const submit = (event) => {
    event.preventDefault()
    const found = {}
    if (!aim.trim()) found.aim = 'Write what you want to do.'
    if (value === null) found.number = 'Write a number, for example 8 or 2.5.'
    else if (value === 0) found.number = 'The number must be more than 0.'
    if (weekdays && weekdays.length === 0) found.days = 'Pick at least one day.'
    if (!isKey(startsOn)) found.start = 'Pick the day this goal starts.'
    else if (!fixed && isDay && !repeats && startsOn < today) found.start = 'Pick today or a day ahead.'
    setErrors(found)
    setAdded('')
    if (found.aim) return aimField.current.focus()
    if (found.days) return daysField.current.querySelector('input').focus()
    if (found.number) return numberField.current.focus()
    if (found.start) return startField.current.focus()

    onSave({
      aim: aim.trim(),
      period,
      number: value,
      unit: unit.trim(),
      details: details.trim(),
      repeats,
      weekdays,
      remindAt: isDay && remindAt ? remindAt : null,
      startsOn,
    })
    if (goal) return
    // Ready for the next goal right away. The period stays, and for daily goals
    // which days too, since people plan a few goals of one kind in a row.
    setAdded(aim.trim())
    setAim('')
    setAmount('1')
    setUnit('')
    setDetails('')
    setPicked([])
    setRemindAt('')
    if (!isDay) setRepeats(true)
    setStartsOn(today)
    if (stays) aimField.current.focus()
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

      <div data-period={period}>
        <Segmented
          legend="Period"
          name="period"
          options={PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
          disabled={locked}
        />
      </div>

      {isDay && (
        <Segmented
          legend="Which days"
          name="days"
          options={DAY_OPTIONS}
          value={dayMode}
          onChange={pickDayMode}
          disabled={fixed}
        />
      )}

      {isDay && dayMode === 'weekdays' && (
        <div className="field">
          <WeekdayPicks
            ref={daysField}
            picked={picked}
            onChange={setPicked}
            weekStart={weekStart}
            disabled={fixed}
            errorId={errors.days && `${id}-days-error`}
          />
          <FieldError id={`${id}-days-error`} text={errors.days} />
        </div>
      )}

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
              ? `Reads as: ${describeGoal({ period, unit: unit.trim(), repeats, weekdays, startsOn }, value)}`
              : 'How many times, pages, hours…'}
          </p>
        )}
      </div>

      <div className="schedule">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-start`}>
            {repeats ? 'Starts on' : isDay ? 'On' : `In the ${period} of`}
          </label>
          <input
            ref={startField}
            id={`${id}-start`}
            className="input"
            type="date"
            value={startsOn}
            min={isDay && !repeats && !fixed ? today : undefined}
            disabled={fixed}
            aria-invalid={Boolean(errors.start)}
            aria-describedby={errors.start ? `${id}-start-error` : undefined}
            onChange={(event) => setStartsOn(event.target.value)}
          />
        </div>
        {isDay ? (
          !repeats &&
          !fixed && (
            <div className="quick-dates">
              <button type="button" className="button" onClick={() => setStartsOn(today)}>
                Today
              </button>
              <button type="button" className="button" onClick={() => setStartsOn(addDays(today, 1))}>
                Tomorrow
              </button>
            </div>
          )
        ) : (
          <label className="switch">
            <input
              type="checkbox"
              role="switch"
              checked={repeats}
              disabled={fixed}
              onChange={(event) => setRepeats(event.target.checked)}
            />
            {repeats ? `Repeat every ${period}` : `Only one ${period}`}
          </label>
        )}
        <FieldError id={`${id}-start-error`} text={errors.start} />
      </div>

      {isDay && (
        <div className="field">
          <label className="field-label" htmlFor={`${id}-remind`}>
            Remind me at <span className="optional">(optional)</span>
          </label>
          <div className="time-row">
            <input
              id={`${id}-remind`}
              className="input input-time"
              type="time"
              value={remindAt}
              aria-describedby={remindAt ? `${id}-remind-hint` : undefined}
              onChange={(event) => setRemindAt(event.target.value)}
            />
            {remindAt && (
              <button type="button" className="button button-quiet" onClick={() => setRemindAt('')}>
                <X size={16} aria-hidden="true" />
                No reminder
              </button>
            )}
          </div>
          {remindAt && (
            <p className="field-hint" id={`${id}-remind-hint`}>
              Not when the goal is already done by then.{' '}
              {!notifies && (
                <>
                  Turn on notifications in <Link to="/reminders">Reminders</Link> first.
                </>
              )}
            </p>
          )}
        </div>
      )}

      <div className="field">
        <label className="field-label" htmlFor={`${id}-details`}>
          Details <span className="optional">(optional)</span>
        </label>
        <textarea
          id={`${id}-details`}
          className="input"
          value={details}
          maxLength={1000}
          rows={2}
          onChange={(event) => setDetails(event.target.value)}
        />
      </div>

      {dateHasCome ? (
        <div className="move-once">
          {canMove(goal) ? (
            <>
              <p className="field-hint">
                The day of this aim has come, so its date stays. If it can’t be done today, you may move it once.
              </p>
              <button type="button" className="button" onClick={() => onMove(addDays(today, 1))}>
                <CalendarArrowUp size={16} aria-hidden="true" />
                Move to tomorrow
              </button>
            </>
          ) : (
            goal.movedFrom && (
              <p className="field-hint">
                Moved from {formatDate(goal.movedFrom)}. It can’t be moved again, so today is the day.
              </p>
            )
          )}
        </div>
      ) : (
        locked && (
          <p className="field-hint">
            You have already logged progress here, so the period, days and start stay as they are. A new number counts
            from this {period} on, and every {period} before keeps its score.
          </p>
        )
      )}

      <div className="button-row goal-form-save">
        <button type="submit" className="button button-main">
          {goal ? 'Save changes' : 'Add goal'}
        </button>
        {goal && (
          <Link className="button" to={closeTo}>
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
