import { CircleAlert, FolderOpen, MonitorSmartphone, Sparkles, WifiOff } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from '../data/useStore.js'
import { useOpenFile } from '../sections/profile/OpenFile.jsx'
import { canSync, openSync } from '../sync/session.js'
import { InstallButton } from './InstallButton.jsx'
import { Logo } from './Logo.jsx'
import { YearArt } from './YearArt.jsx'
import './welcome.css'

/**
 * The first screen on a new device. There are no accounts: starting fresh
 * makes a profile here, and opening a file brings back everything from
 * another device.
 */
export function Welcome({ onDone }) {
  const { data, dispatch } = useStore()
  const navigate = useNavigate()
  const picker = useRef(null)
  const nameId = useId()
  const [name, setName] = useState('')
  const { openFile, error, dialog } = useOpenFile(onDone)

  const start = (event) => {
    event.preventDefault()
    if (name.trim()) dispatch({ type: 'profile/save', profile: { ...data.profile, name: name.trim() } })
    onDone()
    navigate('/plan')
  }

  return (
    <main className="welcome" id="main" tabIndex={-1}>
      <div className="welcome-inner">
        <header className="welcome-head">
          <Logo />
          <YearArt />
          <h1>Welcome</h1>
          <p className="welcome-lead">
            Plan goals for each day, week, month and year, log what you did, and watch your year turn green.
          </p>
        </header>

        <div className="welcome-ways">
        <form className="welcome-card panel" onSubmit={start} aria-labelledby="welcome-new">
          <h2 id="welcome-new">New here</h2>
          <label className="field-label" htmlFor={nameId}>
            Your name
          </label>
          <input
            id={nameId}
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="given-name"
            maxLength={60}
            placeholder="You can add it later"
          />
          <button type="submit" className="button button-main">
            <Sparkles size={16} aria-hidden="true" />
            Start fresh
          </button>
        </form>

        <section className="welcome-card panel" aria-labelledby="welcome-back">
          <h2 id="welcome-back">Already use Just-Tracker?</h2>
          <p>Copy everything from your other device over the same <span className="keep">Wi-Fi</span>, or open the file you saved there in Profile.</p>
          <div className="button-row">
            {canSync() && (
              <button type="button" className="button" onClick={() => openSync()}>
                <MonitorSmartphone size={16} aria-hidden="true" />
                Copy from my other device
              </button>
            )}
            <button type="button" className="button" onClick={() => picker.current.click()}>
              <FolderOpen size={16} aria-hidden="true" />
              Open my file
            </button>
          </div>
          {error && (
            <p className="field-error" role="alert">
              <CircleAlert size={15} aria-hidden="true" />
              {error}
            </p>
          )}
          <input
            ref={picker}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Just-Tracker file"
            onChange={(event) => {
              openFile(event.target.files[0])
              event.target.value = ''
            }}
          />
        </section>

        <p className="welcome-note">
          <WifiOff size={15} aria-hidden="true" />
          No account and no internet needed. Your data stays on this device.
        </p>
        <div className="welcome-more">
          <InstallButton />
          <a className="button button-quiet" href={`${window.location.pathname}?demo`}>
            Look around first
          </a>
        </div>
        </div>
      </div>
      {dialog}
    </main>
  )
}
