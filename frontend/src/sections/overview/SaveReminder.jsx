import { FileDown, HardDriveDownload } from 'lucide-react'
import { reminderDue, snoozeReminder, useLastSaved } from '../../data/backupFile.js'
import { syncDue, useDevices } from '../../data/devices.js'
import { useSaveBackup } from '../../data/useSaveBackup.js'
import { useStore } from '../../data/useStore.js'
import { plural } from '../../lib/text.js'

/**
 * A quiet note when the user's own file is a week old, or was never saved.
 * The data in the app is safe, but a phone can be lost: the file is the copy
 * that survives that.
 */
export function SaveReminder() {
  const { data, demo } = useStore()
  const save = useSaveBackup()
  const { saved, snoozed } = useLastSaved()
  // One reminder at a time: syncing first, as it also makes a second copy.
  const syncFirst = syncDue(useDevices())
  const due = !demo && !syncFirst && reminderDue({ data, saved, snoozed })
  if (!due) return null

  return (
    <section className="notice" aria-labelledby="save-reminder-title">
      <HardDriveDownload size={20} aria-hidden="true" />
      <div>
        <h2 id="save-reminder-title">
          {due.never ? 'Keep a copy of your data' : `Last saved to a file ${plural(due.days, 'day')} ago`}
        </h2>
        <p>Save a file you keep, in case this device is lost or cleared.</p>
      </div>
      <div className="button-row">
        <button type="button" className="button button-main" onClick={() => save()}>
          <FileDown size={16} aria-hidden="true" />
          Save now
        </button>
        <button type="button" className="button button-quiet" onClick={() => snoozeReminder()}>
          Later
        </button>
      </div>
    </section>
  )
}
