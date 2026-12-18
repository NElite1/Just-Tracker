import { MonitorSmartphone, RefreshCw } from 'lucide-react'
import { snoozeSync, syncDue, useDevices } from '../../data/devices.js'
import { useStore } from '../../data/useStore.js'
import { plural } from '../../lib/text.js'
import { canSync, openSync } from '../../sync/session.js'

/** A note when a device the user has synced before was left behind for a week. */
export function SyncReminder() {
  const { demo, problem } = useStore()
  const due = syncDue(useDevices())
  if (demo || problem === 'load' || !due || !canSync()) return null

  return (
    <section className="notice" aria-labelledby="sync-reminder-title">
      <MonitorSmartphone size={20} aria-hidden="true" />
      <div>
        <h2 id="sync-reminder-title">
          Last synced with {due.device.name} {plural(due.days, 'day')} ago
        </h2>
        <p>Open Just-Tracker on both, on the same <span className="keep">Wi-Fi</span> or hotspot, and press Sync on each.</p>
      </div>
      <div className="button-row">
        <button type="button" className="button button-main" onClick={() => openSync(due.device)}>
          <RefreshCw size={16} aria-hidden="true" />
          Sync now
        </button>
        <button type="button" className="button button-quiet" onClick={() => snoozeSync()}>
          Later
        </button>
      </div>
    </section>
  )
}
