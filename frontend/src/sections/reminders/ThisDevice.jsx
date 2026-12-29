import { BellRing } from 'lucide-react'
import { useStore } from '../../data/useStore.js'
import { keepToday, sendTest, turnOff, turnOn, useDevice, useNotifyState } from '../../reminders/useDevice.js'
import { InstallButton } from '../../shell/InstallButton.jsx'
import { useInstallState } from '../../shell/install.js'
import { useToast } from '../../ui/useToast.js'

const isPhone = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches

/** Whether this device notifies. Not part of the data: a phone may ring and a laptop stay quiet. */
export function ThisDevice() {
  const { data, demo } = useStore()
  const device = useDevice()
  const state = useNotifyState()
  const toast = useToast()
  const isOn = Boolean(device?.on) && state === 'ready'

  const toggle = async (on) => {
    if (!on) return turnOff()
    if (!(await turnOn(data))) toast({ text: 'Notifications stay off, as they were not allowed.' })
  }

  return (
    <section id="this-device" className="panel" aria-labelledby="this-device-title">
      <h2 id="this-device-title">This device</h2>
      {demo ? (
        <p className="field-hint">Reminders are off in the example.</p>
      ) : state === 'browser' ? (
        <OnlyInstalled />
      ) : state === 'later' ? (
        <p>
          The Android app can’t ring yet, that comes in a later version. You can already set the times below. Until then,
          Just-Tracker installed from the browser rings while it is open.
        </p>
      ) : state === 'unsupported' ? (
        <p>This device can’t show notifications from Just-Tracker.</p>
      ) : state === 'blocked' ? (
        <p>
          Notifications from Just-Tracker are blocked. Allow them in the app or notification settings of this device, then
          come back here.
        </p>
      ) : (
        device && (
          <>
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={isOn}
                onChange={(event) => toggle(event.target.checked)}
              />
              Notify on this device
            </label>
            {isOn && (
              <>
                <label className="switch">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={Boolean(device.keepToday)}
                    onChange={(event) => keepToday(event.target.checked)}
                  />
                  Keep today’s goals in notifications
                </label>
                <button type="button" className="button" onClick={sendTest}>
                  <BellRing size={16} aria-hidden="true" />
                  Send a test
                </button>
                <p className="field-hint">
                  Nothing came? Look at “Do not disturb” and the notification settings of this device.
                </p>
              </>
            )}
            <p className="field-hint">
              {isPhone()
                ? 'Reminders ring while Just-Tracker is open. A phone pauses it soon after you leave, so later ones may not ring. Today’s goals stay in notifications, and their buttons work after you close the app.'
                : 'Reminders ring while Just-Tracker is open or minimized. After you close the window they don’t.'}
            </p>
          </>
        )
      )}
    </section>
  )
}

function OnlyInstalled() {
  const install = useInstallState()
  return (
    <>
      <p>
        Reminders work in the installed app, not in a browser tab.{' '}
        {install === 'installed'
          ? 'Just-Tracker is installed, so open it from its own icon and turn them on there.'
          : install === 'none'
            ? 'Open Just-Tracker from its own icon. If it isn’t installed yet, look for Install in the browser’s menu.'
            : 'Install it, open it from its own icon and turn them on there.'}{' '}
        The times below can be set here too.
      </p>
      <InstallButton />
    </>
  )
}
