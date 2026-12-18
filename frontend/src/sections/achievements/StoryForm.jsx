import { CircleAlert, ImagePlus, Trash2, X } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'
import { createId } from '../../data/model.js'
import { isKey } from '../../lib/dates.js'
import { PhotoError, shrinkPhoto } from '../../lib/images.js'
import { UnsavedGuard } from '../../ui/UnsavedGuard.jsx'

/** Writes or changes a story. `kept` holds the photos already saved for it. */
export function StoryForm({ story, draft, kept = {}, today, onSave, onCancel, onDelete }) {
  const id = useId()
  const titleField = useRef(null)
  const dateField = useRef(null)
  const picker = useRef(null)

  const [title, setTitle] = useState(story?.title ?? draft?.title ?? '')
  const [date, setDate] = useState(story?.date ?? draft?.date ?? today)
  const [text, setText] = useState(story?.text ?? '')
  const [photos, setPhotos] = useState(() =>
    (story?.photoIds ?? []).map((photoId) => ({ id: photoId, url: kept[photoId] })),
  )
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const goal = story?.goal ?? draft?.goal ?? null

  // Saving and cancelling also leave the page, and then nothing must ask.
  const finished = useRef(false)
  const changed =
    title !== (story?.title ?? draft?.title ?? '') ||
    text !== (story?.text ?? '') ||
    photos.some((photo) => photo.isNew)
  const isUnsaved = useCallback(() => changed && !finished.current, [changed])

  const addPhotos = async (files) => {
    setBusy(true)
    setErrors((now) => ({ ...now, photos: undefined }))
    const made = []
    const failed = []
    for (const file of files) {
      try {
        made.push({ id: createId(), url: await shrinkPhoto(file), isNew: true })
      } catch (error) {
        failed.push(error instanceof PhotoError ? error.message : `“${file.name}” could not be added.`)
      }
    }
    setPhotos((now) => [...now, ...made])
    if (failed.length) setErrors((now) => ({ ...now, photos: failed.join(' ') }))
    setBusy(false)
  }

  const submit = (event) => {
    event.preventDefault()
    const found = {}
    if (!title.trim()) found.title = 'Give it a title.'
    if (!isKey(date)) found.date = 'Pick the day it happened.'
    setErrors(found)
    if (found.title) return titleField.current.focus()
    if (found.date) return dateField.current.focus()

    finished.current = true
    onSave(
      {
        id: story?.id ?? createId(),
        date,
        title: title.trim(),
        text: text.trim(),
        photoIds: photos.map((photo) => photo.id),
        goal,
      },
      Object.fromEntries(photos.filter((photo) => photo.isNew).map((photo) => [photo.id, photo.url])),
    )
  }

  return (
    <form className="story-form panel" onSubmit={submit} noValidate aria-label={story ? 'Change story' : 'New story'}>
      <div className="story-form-top">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-title`}>
            What did you achieve?
          </label>
          <input
            ref={titleField}
            id={`${id}-title`}
            className="input"
            value={title}
            maxLength={160}
            autoFocus
            autoComplete="off"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? `${id}-title-error` : undefined}
            onChange={(event) => setTitle(event.target.value)}
          />
          {errors.title && (
            <p className="field-error" id={`${id}-title-error`}>
              <CircleAlert size={15} aria-hidden="true" />
              {errors.title}
            </p>
          )}
        </div>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-date`}>
            When
          </label>
          <input
            ref={dateField}
            id={`${id}-date`}
            className="input"
            type="date"
            value={date}
            max={today}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? `${id}-date-error` : undefined}
            onChange={(event) => setDate(event.target.value)}
          />
          {errors.date && (
            <p className="field-error" id={`${id}-date-error`}>
              <CircleAlert size={15} aria-hidden="true" />
              {errors.date}
            </p>
          )}
        </div>
      </div>

      <div className="field">
        <label className="field-label" htmlFor={`${id}-text`}>
          The story <span className="optional">(optional)</span>
        </label>
        <textarea
          id={`${id}-text`}
          className="input"
          rows={6}
          value={text}
          placeholder="How it went, what was hard, who helped"
          onChange={(event) => setText(event.target.value)}
        />
      </div>

      {photos.length > 0 && (
        <ul className="photo-picks">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <img src={photo.url} alt={`Attached ${index + 1}`} />
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => setPhotos((now) => now.filter((item) => item.id !== photo.id))}
              >
                <X size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {errors.photos && (
        <p className="field-error" role="alert">
          <CircleAlert size={15} aria-hidden="true" />
          {errors.photos}
        </p>
      )}

      <div className="button-row">
        <button type="submit" className="button button-main" disabled={busy}>
          Save story
        </button>
        <button type="button" className="button" disabled={busy} onClick={() => picker.current.click()}>
          <ImagePlus size={16} aria-hidden="true" />
          {busy ? 'Adding photos…' : 'Add photos'}
        </button>
        <button
          type="button"
          className="button button-quiet"
          onClick={() => {
            finished.current = true
            onCancel()
          }}
        >
          Cancel
        </button>
        {onDelete && (
          <button type="button" className="button button-quiet button-danger story-delete" onClick={onDelete}>
            <Trash2 size={16} aria-hidden="true" />
            Delete
          </button>
        )}
      </div>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Photos"
        onChange={(event) => {
          addPhotos([...event.target.files])
          event.target.value = ''
        }}
      />
      <UnsavedGuard isUnsaved={isUnsaved} what="story" />
    </form>
  )
}
