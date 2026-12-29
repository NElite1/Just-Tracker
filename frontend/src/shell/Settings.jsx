import { Monitor, Moon, Sun, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { forgetEverything } from '../data/devices.js'
import { emptyData } from '../data/model.js'
import { forgetPlace } from '../data/savedPlace.js'
import { useStore } from '../data/useStore.js'
import { isEmptyData } from '../sections/profile/OpenFile.jsx'
import { ConfirmDialog } from '../ui/ConfirmDialog.jsx'
import { Segmented } from '../ui/Segmented.jsx'
import { InstallButton } from './InstallButton.jsx'
import { useInstallState } from './install.js'
import { useTheme } from './useTheme.js'

const THEMES = [
  { value: 'day', label: 'Day', Icon: Sun },
  { value: 'night', label: 'Night', Icon: Moon },
  { value: 'system', label: 'Auto', Icon: Monitor },
]

const WEEK_STARTS = [
  { value: 'monday', label: 'Monday' },
  { value: 'sunday', label: 'Sunday' },
]

const SHORTCUTS = [
  ['Section sidebar', ['Ctrl', 'B']],
  ['Settings', ['Ctrl', 'Alt', 'B']],
  ['Move through the year', ['Arrow keys']],
  ['Pick a day', ['Enter']],
]

export function Settings() {
  const { data, dispatch, demo } = useStore()
  const { choice, setTheme } = useTheme()
  const install = useInstallState()
  const [confirming, setConfirming] = useState(false)
  const isEmpty = isEmptyData(data)

  return (
    <>
      <h2 className="sidebar-title">Settings</h2>

      <section className="settings-group">
        <Segmented legend="Mode" name="theme" options={THEMES} value={choice} onChange={setTheme} />
        <p className="field-hint">Auto follows your device.</p>
      </section>

      <section className="settings-group">
        <Segmented
          legend="Week starts on"
          name="week-start"
          options={WEEK_STARTS}
          value={data.settings.weekStart}
          onChange={(weekStart) => dispatch({ type: 'settings/set', settings: { weekStart } })}
        />
      </section>

      {install !== 'none' && (
        <section className="settings-group">
          <h3 className="settings-heading">Get the app</h3>
          <p className="field-hint">
            {install === 'installed'
              ? 'Just-Tracker is installed. It opens from its own icon and works without internet.'
              : 'Install Just-Tracker to open it from its own icon, full screen and without internet.'}
          </p>
          <InstallButton />
        </section>
      )}

      <section className="settings-group settings-shortcuts">
        <h3 className="settings-heading">Shortcuts</h3>
        <dl className="shortcuts">
          {SHORTCUTS.map(([name, keys]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                {keys.map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="settings-group">
        <h3 className="settings-heading">Your data</h3>
        <p className="field-hint">
          Everything stays on your devices. Save your own file or sync another device from{' '}
          <Link to="/profile">Profile</Link>
          .
        </p>
        <button type="button" className="button button-danger" disabled={isEmpty} onClick={() => setConfirming(true)}>
          <Trash2 size={16} aria-hidden="true" />
          Delete everything
        </button>
      </section>

      <ConfirmDialog
        open={confirming}
        title="Delete everything?"
        action="Delete everything"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          dispatch({ type: 'replace', data: emptyData() })
          if (!demo) {
            forgetEverything()
            // The user may want the file back that was saved before this.
            forgetPlace()
          }
          setConfirming(false)
        }}
      >
        <p>
          All goals, progress, reminders, stories, photos, your profile and the list of synced devices will be removed from this
          device. This can’t be undone. If you may want them back, save a copy in Profile first. Your other devices keep
          what they have.
        </p>
      </ConfirmDialog>
    </>
  )
}
