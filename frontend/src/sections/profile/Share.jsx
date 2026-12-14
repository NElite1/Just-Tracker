import { CircleAlert, FileDown, FolderOpen } from 'lucide-react'
import { useRef, useState } from 'react'
import { BackupError, backupName, readBackup, summarize, toBackup } from '../../data/backup.js'
import { useStore } from '../../data/useStore.js'
import { formatNumber, plural } from '../../lib/text.js'
import { ConfirmDialog } from '../../ui/ConfirmDialog.jsx'
import { useToast } from '../../ui/useToast.js'

const ROWS = [
  ['goals', 'Goals'],
  ['days', 'Active days'],
  ['stories', 'Stories'],
  ['photos', 'Photos'],
]

const moment = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' })

/** Moves everything to another device as one JSON file, and opens such a file. */
export function Share({ onOpened }) {
  const { data, dispatch, today } = useStore()
  const toast = useToast()
  const picker = useRef(null)
  const [found, setFound] = useState(null)
  const [error, setError] = useState(null)
  const here = summarize(data)
  const isEmpty = !here.goals && !here.stories && !data.profile.name

  const saveFile = () => {
    const url = URL.createObjectURL(new Blob([toBackup(data)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = backupName(today)
    link.click()
    // The download has its own copy by then.
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const openFile = async (file) => {
    if (!file) return
    setError(null)
    try {
      setFound(readBackup(await file.text()))
    } catch (problem) {
      if (!(problem instanceof BackupError)) console.error(problem)
      setError(problem instanceof BackupError ? problem.message : 'This file could not be opened.')
    }
  }

  const there = found && summarize(found.data)

  return (
    <section id="share" className="share" aria-labelledby="share-title">
      <h2 id="share-title">Share with your other devices</h2>
      <p>
        Your data lives only on this device. To move or copy it, save it as one file, send the file any way you like
        (Bluetooth, USB, a message to yourself), and open it in Just-Tracker on the other device.
      </p>
      <div className="button-row">
        <button type="button" className="button button-main" onClick={saveFile} disabled={isEmpty}>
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

      <ConfirmDialog
        open={Boolean(found)}
        title="Replace what is on this device?"
        action="Replace with the file"
        danger={!isEmpty}
        onCancel={() => setFound(null)}
        onConfirm={() => {
          dispatch({ type: 'replace', data: found.data })
          setFound(null)
          onOpened()
          toast({ text: `File opened: ${plural(there.goals, 'goal')}, ${plural(there.days, 'active day')}.` })
        }}
      >
        {there && (
          <>
            <table className="compare">
              <thead>
                <tr>
                  <td />
                  <th scope="col">This device</th>
                  <th scope="col">The file</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([key, name]) => (
                  <tr key={key}>
                    <th scope="row">{name}</th>
                    <td>{formatNumber(here[key])}</td>
                    <td>{formatNumber(there[key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {found.savedAt && <p>The file was saved on {moment.format(found.savedAt)}.</p>}
            {!isEmpty && (
              <p>
                Everything on this device is replaced, not mixed.{' '}
                <button type="button" className="text-button" onClick={saveFile}>
                  Save this device first
                </button>
              </p>
            )}
          </>
        )}
      </ConfirmDialog>
    </section>
  )
}
