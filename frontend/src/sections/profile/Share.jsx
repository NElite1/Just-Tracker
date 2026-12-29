import { CircleAlert, FileDown, FolderOpen, Link2, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { summarize } from '../../data/backup.js'
import { useLastSaved } from '../../data/backupFile.js'
import {
  allowLinkedFile,
  canLinkFile,
  linkFile,
  unlinkFile,
  useLinkedFile,
} from '../../data/linkedFile.js'
import { canReplace, useHasPlace } from '../../data/savedPlace.js'
import { useSaveBackup } from '../../data/useSaveBackup.js'
import { useStore } from '../../data/useStore.js'
import { plural } from '../../lib/text.js'
import { InstallButton } from '../../shell/InstallButton.jsx'
import { platform } from '../../shell/platform.js'
import { isEmptyData, useOpenFile } from './OpenFile.jsx'

const moment = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' })

/** Your data as one JSON file: save it, keep it up to date, move it to another device. */
export function Share({ onOpened }) {
  const { data, demo } = useStore()
  const save = useSaveBackup()
  const hasPlace = useHasPlace() && !demo
  const picker = useRef(null)
  const { openFile, error, dialog } = useOpenFile(onOpened)
  const { saved } = useLastSaved()
  const here = summarize(data)
  const isEmpty = isEmptyData(data)

  return (
    <section id="share" className="share panel" aria-labelledby="share-title">
      <h2 id="share-title">Your data file</h2>
      <p>
        Your data lives in this app, on this device, and stays after you close it. Save it as one file to keep your own
        copy, or to move to another device: send the file any way you like and open it in Just-Tracker there.
      </p>
      <div className="button-row">
        <button
          type="button"
          className="button button-main"
          onClick={() => save()}
          disabled={isEmpty}
        >
          <FileDown size={16} aria-hidden="true" />
          Save file
        </button>
        <button type="button" className="button" onClick={() => picker.current.click()}>
          <FolderOpen size={16} aria-hidden="true" />
          Open file
        </button>
      </div>
      <p className="field-hint">
        {isEmpty
          ? 'There is nothing to save yet.'
          : `The file holds ${[
              plural(here.goals, 'goal'),
              plural(here.days, 'active day'),
              plural(here.stories, 'story', 'stories'),
              plural(here.photos, 'photo'),
            ].join(', ')} and your profile. Anyone who has it can read it.`}
      </p>
      {!isEmpty && !demo && (
        <p className="field-hint">
          {hasPlace ? (
            <>
              Saving again replaces your older file.{' '}
              <button type="button" className="text-button" onClick={() => save('new')}>
                Save to another place
              </button>
            </>
          ) : canReplace() ? (
            'You pick a place once. After that, saving again replaces your older file.'
          ) : (
            'Every save makes a new file here, as this browser can’t replace the older one. Keep the newest.'
          )}
        </p>
      )}
      {!demo && (
        <ul className="share-status">
          <li>Last saved to a file: {saved ? moment.format(new Date(saved)) : 'never on this device'}</li>
          <KeptStatus />
        </ul>
      )}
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
      {!demo && canLinkFile() && <LinkedFile />}
      {dialog}
    </section>
  )
}

/** Whether the browser promised to keep the data, as far as it says. */
function KeptStatus() {
  const [kept, setKept] = useState(null)
  useEffect(() => {
    navigator.storage?.persisted?.().then(setKept, () => {})
  }, [])
  const isAndroid = platform() === 'android'
  if (kept === null && !isAndroid) return null
  return kept || isAndroid ? (
    <li>
      <ShieldCheck size={15} aria-hidden="true" />
      {isAndroid ? 'Kept in this app, also after closing. Uninstalling it deletes the data.' : 'Kept on this device, also after closing.'}
    </li>
  ) : (
    <li>
      <TriangleAlert size={15} aria-hidden="true" />
      <span>
        Kept after closing, but the browser may clear it when space runs low. Installing the app keeps it safer.{' '}
        <InstallButton className="text-button" label="Install" />
      </span>
    </li>
  )
}

/** Computers only: one file that every change is written to. */
function LinkedFile() {
  const { data } = useStore()
  const { status, name } = useLinkedFile()
  const [problem, setProblem] = useState(null)

  const run = (action) => async () => {
    setProblem(null)
    try {
      await action()
    } catch (error) {
      console.warn(error)
      setProblem('That file could not be written. Pick another place.')
    }
  }

  return (
    <div className="linked-file" role="group" aria-labelledby="linked-title">
      <h3 id="linked-title">Keep a file up to date</h3>
      {status === 'none' && (
        <>
          <p>Pick a file once, and every change is saved to it by itself. Handy in a folder that is backed up.</p>
          <button type="button" className="button" onClick={run(() => linkFile(data))}>
            <Link2 size={16} aria-hidden="true" />
            Link a file…
          </button>
        </>
      )}
      {status === 'on' && <p>Every change is saved to {name}.</p>}
      {status === 'paused' && (
        <>
          <p>Saving to {name} is paused. The browser asks again after a restart.</p>
          <button type="button" className="button button-main" onClick={run(() => allowLinkedFile(data))}>
            Allow
          </button>
        </>
      )}
      {status === 'failed' && <p className="field-error">{name} could not be written. Link a file again.</p>}
      {status !== 'none' && (
        <button type="button" className="text-button" onClick={unlinkFile}>
          Stop saving to {name}
        </button>
      )}
      {problem && (
        <p className="field-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  )
}
