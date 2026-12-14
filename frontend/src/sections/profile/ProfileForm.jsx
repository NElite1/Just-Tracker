import { CircleAlert, ImagePlus, UserRound } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { isKey } from '../../lib/dates.js'
import { PhotoError, shrinkPhoto } from '../../lib/images.js'
import { Segmented } from '../../ui/Segmented.jsx'

const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
]

/** Every field may stay empty. */
export function ProfileForm({ profile, today, onSave, onCancel }) {
  const id = useId()
  const picker = useRef(null)
  const [name, setName] = useState(profile.name)
  const [photo, setPhoto] = useState(profile.photo)
  const [gender, setGender] = useState(profile.gender)
  const [birthdate, setBirthdate] = useState(profile.birthdate ?? '')
  const [bio, setBio] = useState(profile.bio)
  const [errors, setErrors] = useState({})

  const choosePhoto = async (file) => {
    if (!file) return
    try {
      setPhoto(await shrinkPhoto(file, { max: 512, square: true }))
      setErrors((now) => ({ ...now, photo: undefined }))
    } catch (error) {
      const text = error instanceof PhotoError ? error.message : 'This photo could not be added.'
      setErrors((now) => ({ ...now, photo: text }))
    }
  }

  const submit = (event) => {
    event.preventDefault()
    if (birthdate && (!isKey(birthdate) || birthdate > today)) {
      setErrors({ birthdate: 'Pick a day that has already been.' })
      document.getElementById(`${id}-birthdate`).focus()
      return
    }
    onSave({ name: name.trim(), photo, gender, birthdate: birthdate || null, bio: bio.trim() })
  }

  return (
    <form className="profile-form" onSubmit={submit} noValidate>
      <div className="photo-field">
        {photo ? (
          <img className="photo" src={photo} alt="Your photo" />
        ) : (
          <span className="photo photo-empty" aria-hidden="true">
            <UserRound size={56} strokeWidth={1.25} />
          </span>
        )}
        <div className="button-row">
          <button type="button" className="button" onClick={() => picker.current.click()}>
            <ImagePlus size={16} aria-hidden="true" />
            {photo ? 'Other photo' : 'Add photo'}
          </button>
          {photo && (
            <button type="button" className="button button-quiet" onClick={() => setPhoto(null)}>
              Remove
            </button>
          )}
        </div>
        {errors.photo && (
          <p className="field-error" role="alert">
            <CircleAlert size={15} aria-hidden="true" />
            {errors.photo}
          </p>
        )}
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          aria-label="Photo"
          onChange={(event) => {
            choosePhoto(event.target.files[0])
            event.target.value = ''
          }}
        />
      </div>

      <div className="profile-fields">
        <div className="field">
          <label className="field-label" htmlFor={`${id}-name`}>
            Name
          </label>
          <input
            id={`${id}-name`}
            className="input"
            value={name}
            maxLength={80}
            autoComplete="name"
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="gender-row">
          <Segmented legend="Gender" name="gender" options={GENDERS} value={gender} onChange={setGender} />
          {gender && (
            <button type="button" className="button button-quiet" onClick={() => setGender(null)}>
              Leave empty
            </button>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor={`${id}-birthdate`}>
            Birthdate
          </label>
          <input
            id={`${id}-birthdate`}
            className="input birthdate"
            type="date"
            value={birthdate}
            max={today}
            autoComplete="bday"
            aria-invalid={Boolean(errors.birthdate)}
            aria-describedby={errors.birthdate ? `${id}-birthdate-error` : undefined}
            onChange={(event) => setBirthdate(event.target.value)}
          />
          {errors.birthdate && (
            <p className="field-error" id={`${id}-birthdate-error`}>
              <CircleAlert size={15} aria-hidden="true" />
              {errors.birthdate}
            </p>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor={`${id}-bio`}>
            Bio
          </label>
          <textarea
            id={`${id}-bio`}
            className="input"
            rows={4}
            maxLength={1000}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
          />
        </div>

        <div className="button-row">
          <button type="submit" className="button button-main">
            Save profile
          </button>
          {onCancel && (
            <button type="button" className="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
