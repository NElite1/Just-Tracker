import { Plus, Trash2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { createReminder } from '../../data/model.js'
import { useStore } from '../../data/useStore.js'
import { describeWeekdays } from '../../lib/text.js'
import { FieldError } from '../../ui/FieldError.jsx'
import { Segmented } from '../../ui/Segmented.jsx'
import { useToast } from '../../ui/useToast.js'
import { WeekdayPicks } from '../../ui/WeekdayPicks.jsx'

const DAY_OPTIONS = [
  { value: 'every', label: 'Every day' },
  { value: 'weekdays', label: 'Some days' },
]

/** Reminders of the user's own that aren't goals: a text, a time and the days. */
export function OwnReminders() {
  const { data, dispatch } = useStore()
  const toast = useToast()
  // null, 'new', or the id of the one being changed.
  const [editing, setEditing] = useState(null)
  const reminders = [...data.reminders].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))

  const save = (reminder) => {
    dispatch({ type: 'reminder/save', reminder })
    setEditing(null)
  }
  const remove = ({ id, ...rest }) => {
    dispatch({ type: 'reminder/delete', id })
    setEditing(null)
    toast({
      text: `Reminder deleted: ${rest.text}`,
      // With a new id, because synced devices remember the old one as deleted.
      action: { label: 'Undo', onClick: () => dispatch({ type: 'reminder/save', reminder: createReminder(rest) }) },
    })
  }

  const form = (reminder) => (
    <ReminderForm
      key={reminder?.id ?? 'new'}
      reminder={reminder}
      weekStart={data.settings.weekStart}
      onSave={save}
      onCancel={() => setEditing(null)}
      onDelete={reminder && (() => remove(reminder))}
    />
  )

  return (
    <section id="own-reminders" className="panel" aria-labelledby="own-reminders-title">
      <h2 id="own-reminders-title">My own reminders</h2>
      {reminders.length > 0 && (
        <ul className="reminder-list">
          {reminders.map((reminder) => (
            <li key={reminder.id}>
              {editing === reminder.id ? (
                form(reminder)
              ) : (
                <>
                  <b className="reminder-time">{reminder.at}</b>
                  <div>
                    <span className="reminder-text">{reminder.text}</span>
                    <p>{reminder.weekdays ? `Every ${describeWeekdays(reminder.weekdays)}` : 'Every day'}</p>
                  </div>
                  <button
                    type="button"
                    className="button button-quiet"
                    aria-label={`Change ${reminder.text}`}
                    onClick={() => setEditing(reminder.id)}
                  >
                    Change
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing === 'new' ? (
        <div className="reminder-new">{form()}</div>
      ) : (
        <button type="button" className="button" onClick={() => setEditing('new')}>
          <Plus size={16} aria-hidden="true" />
          Add a reminder
        </button>
      )}
    </section>
  )
}

function ReminderForm({ reminder, weekStart, onSave, onCancel, onDelete }) {
  const id = useId()
  const textField = useRef(null)
  const timeField = useRef(null)
  const daysField = useRef(null)
  const [text, setText] = useState(reminder?.text ?? '')
  const [at, setAt] = useState(reminder?.at ?? '')
  const [mode, setMode] = useState(reminder?.weekdays ? 'weekdays' : 'every')
  const [picked, setPicked] = useState(reminder?.weekdays ?? [])
  const [errors, setErrors] = useState({})

  const submit = (event) => {
    event.preventDefault()
    const found = {}
    if (!text.trim()) found.text = 'Write what to remind you of.'
    if (!at) found.at = 'Pick a time.'
    if (mode === 'weekdays' && !picked.length) found.days = 'Pick at least one day.'
    setErrors(found)
    if (found.text) return textField.current.focus()
    if (found.at) return timeField.current.focus()
    if (found.days) return daysField.current.querySelector('input').focus()
    onSave(createReminder({ id: reminder?.id, text: text.trim(), at, weekdays: mode === 'weekdays' ? picked : null }))
  }

  return (
    <form
      className="reminder-form"
      onSubmit={submit}
      noValidate
      aria-label={reminder ? `Change ${reminder.text}` : 'New reminder'}
    >
      <div className="reminder-what">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-text`}>
            Remind me to
          </label>
          <input
            ref={textField}
            id={`${id}-text`}
            className="input"
            value={text}
            maxLength={120}
            autoComplete="off"
            autoFocus
            placeholder="Start workout"
            aria-invalid={Boolean(errors.text)}
            aria-describedby={errors.text ? `${id}-text-error` : undefined}
            onChange={(event) => setText(event.target.value)}
          />
          <FieldError id={`${id}-text-error`} text={errors.text} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-at`}>
            At
          </label>
          <input
            ref={timeField}
            id={`${id}-at`}
            className="input input-time"
            type="time"
            value={at}
            aria-invalid={Boolean(errors.at)}
            aria-describedby={errors.at ? `${id}-at-error` : undefined}
            onChange={(event) => setAt(event.target.value)}
          />
          <FieldError id={`${id}-at-error`} text={errors.at} />
        </div>
      </div>
      <Segmented legend="Which days" name="reminder-days" options={DAY_OPTIONS} value={mode} onChange={setMode} />
      {mode === 'weekdays' && (
        <div className="field">
          <WeekdayPicks
            ref={daysField}
            picked={picked}
            onChange={setPicked}
            weekStart={weekStart}
            errorId={errors.days && `${id}-days-error`}
          />
          <FieldError id={`${id}-days-error`} text={errors.days} />
        </div>
      )}
      <div className="button-row">
        <button type="submit" className="button button-main">
          {reminder ? 'Save changes' : 'Add reminder'}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
        {onDelete && (
          <button type="button" className="button button-quiet button-danger reminder-delete" onClick={onDelete}>
            <Trash2 size={16} aria-hidden="true" />
            Delete
          </button>
        )}
      </div>
    </form>
  )
}
