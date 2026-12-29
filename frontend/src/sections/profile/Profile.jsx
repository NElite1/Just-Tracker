import { Pencil, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useStore } from '../../data/useStore.js'
import { ageOn, formatDate } from '../../lib/dates.js'
import { Devices } from './Devices.jsx'
import { GetApp } from './GetApp.jsx'
import { ProfileForm } from './ProfileForm.jsx'
import { Share } from './Share.jsx'
import './profile.css'

export function Profile() {
  const { data, dispatch, today } = useStore()
  const { profile } = data
  const isEmpty = !profile.name && !profile.photo && !profile.bio && !profile.birthdate && !profile.gender
  const [editing, setEditing] = useState(false)
  const age = ageOn(profile.birthdate, today)

  return (
    <div className="page profile">
      <section id="about-me" className="about panel" aria-labelledby="about-title">
        {editing || isEmpty ? (
          <>
            <h1 id="about-title" className="page-title">
              {isEmpty ? 'About you' : 'Change profile'}
            </h1>
            <ProfileForm
              profile={profile}
              today={today}
              onCancel={isEmpty ? null : () => setEditing(false)}
              onSave={(next) => {
                dispatch({ type: 'profile/save', profile: next })
                setEditing(false)
              }}
            />
          </>
        ) : (
          <div className="about-view">
            <Photo url={profile.photo} name={profile.name} />
            <div>
              <h1 id="about-title" className="page-title">
                {profile.name || 'No name yet'}
              </h1>
              <dl className="facts">
                {profile.gender && (
                  <div>
                    <dt>Gender</dt>
                    <dd>{profile.gender === 'male' ? 'Male' : 'Female'}</dd>
                  </div>
                )}
                {profile.birthdate && (
                  <div>
                    <dt>Born</dt>
                    <dd>
                      {formatDate(profile.birthdate)}
                      {age !== null && `, ${age} years old`}
                    </dd>
                  </div>
                )}
              </dl>
              {profile.bio && <p className="bio">{profile.bio}</p>}
              <button type="button" className="button" onClick={() => setEditing(true)}>
                <Pencil size={16} aria-hidden="true" />
                Change
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="profile-parts">
        <Devices />
        {/* An opened file brings its own profile, so a form with the old one closes. */}
        <Share onOpened={() => setEditing(false)} />
        <GetApp />
      </div>
    </div>
  )
}

function Photo({ url, name }) {
  if (url) return <img className="photo" src={url} alt={name || 'You'} />
  return (
    <span className="photo photo-empty" aria-hidden="true">
      <UserRound size={56} strokeWidth={1.25} />
    </span>
  )
}
