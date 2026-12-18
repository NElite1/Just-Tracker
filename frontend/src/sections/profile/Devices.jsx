import { MonitorSmartphone, RefreshCw, Undo2 } from 'lucide-react'
import { useId, useState } from 'react'
import { forgetDevice, MAX_NAME, renameMe, useDevices } from '../../data/devices.js'
import { useStore } from '../../data/useStore.js'
import { canSync, openSync, undoSync } from '../../sync/session.js'
import { ConfirmDialog } from '../../ui/ConfirmDialog.jsx'
import { useToast } from '../../ui/useToast.js'

const moment = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' })

/** Syncing with the user's other devices, the ones synced before, and taking the last sync back. */
export function Devices() {
  const { demo, problem } = useStore()
  const { me, devices, undo } = useDevices()
  const [asking, setAsking] = useState(null)
  const toast = useToast()
  const off = demo
    ? 'Syncing is off in the example.'
    : problem === 'load'
      ? 'Syncing is off until your saved data can be read.'
      : canSync()
        ? null
        : 'This browser can’t sync here. Open Just-Tracker from its web address, or move your data file instead.'

  return (
    <section id="devices" className="devices panel" aria-labelledby="devices-title">
      <h2 id="devices-title">My devices</h2>
      <p>
        Bring a phone and a laptop to the same progress over one <span className="keep">Wi-Fi</span> or hotspot. What you did on either is kept on
        both, and the later change wins.
      </p>
      {off ? (
        <p className="field-hint">{off}</p>
      ) : (
        <>
          {me && <DeviceName key={me.name} name={me.name} />}
          {devices.length > 0 && (
            <ul className="device-list">
              {devices.map((device) => (
                <li key={device.id}>
                  <div>
                    <b>{device.name}</b>
                    <p>Last synced {moment.format(new Date(device.lastSync))}</p>
                  </div>
                  <button
                    type="button"
                    className="button"
                    aria-label={`Sync with ${device.name}`}
                    onClick={() => openSync(device)}
                  >
                    <RefreshCw size={16} aria-hidden="true" />
                    Sync
                  </button>
                  <button
                    type="button"
                    className="button button-quiet"
                    aria-label={`Forget ${device.name}`}
                    onClick={() => setAsking({ forget: device })}
                  >
                    Forget
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="button-row">
            <button type="button" className={`button ${devices.length ? '' : 'button-main'}`} onClick={() => openSync()}>
              <MonitorSmartphone size={16} aria-hidden="true" />
              {devices.length ? 'Sync another device' : 'Sync a device'}
            </button>
            {undo && (
              <button type="button" className="button button-quiet" onClick={() => setAsking({ undo })}>
                <Undo2 size={16} aria-hidden="true" />
                Undo last sync
              </button>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(asking?.undo)}
        title="Undo the last sync?"
        action="Undo the sync"
        onCancel={() => setAsking(null)}
        onConfirm={async () => {
          setAsking(null)
          if (await undoSync()) toast({ text: 'The sync was undone on this device.' })
        }}
      >
        {asking?.undo && (
          <>
            <p>
              This device goes back to how it was right before it synced with {asking.undo.name} on{' '}
              {moment.format(new Date(asking.undo.at))}. Anything you changed here after that is lost too.
            </p>
            <p>
              {asking.undo.name} stays as it is.{' '}
              {asking.undo.first
                ? 'It is also taken off your list of devices, so the two need a new code to sync again.'
                : 'The next sync brings its changes back.'}
            </p>
          </>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(asking?.forget)}
        title={`Forget ${asking?.forget?.name}?`}
        action="Forget"
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          forgetDevice(asking.forget.id)
          setAsking(null)
        }}
      >
        <p>Your data stays on both devices. To sync them again you will need a new code.</p>
      </ConfirmDialog>
    </section>
  )
}

function DeviceName({ name }) {
  const id = useId()
  const [text, setText] = useState(name)
  const save = () => (text.trim() ? renameMe(text) : setText(name))
  return (
    <div className="field device-name">
      <label className="field-label" htmlFor={id}>
        This device is called
      </label>
      <input
        id={id}
        className="input"
        value={text}
        maxLength={MAX_NAME}
        autoComplete="off"
        onChange={(event) => setText(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
    </div>
  )
}
