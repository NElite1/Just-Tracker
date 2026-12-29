import { useCallback, useState } from 'react'
import { BackupError, readBackup, summarize } from '../../data/backup.js'
import { forgetPlace } from '../../data/savedPlace.js'
import { useSaveBackup } from '../../data/useSaveBackup.js'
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

/** Nothing worth keeping on this device yet. */
export const isEmptyData = (data) =>
  !data.goals.length && !data.stories.length && !data.reminders.length && !data.profile.name

/**
 * Opening a Just-Tracker file, from a file picker, the Files app or a share.
 * The file is checked in full, then the user sees what it replaces and
 * decides. Gives back `openFile(file)`, the last problem, and the dialog to
 * render.
 */
export function useOpenFile(onOpened = () => {}) {
  const { data, dispatch, demo } = useStore()
  const save = useSaveBackup()
  const toast = useToast()
  const [found, setFound] = useState(null)
  const [error, setError] = useState(null)

  const openFile = useCallback(async (file) => {
    if (!file) return
    setError(null)
    try {
      setFound(readBackup(await file.text()))
    } catch (problem) {
      if (!(problem instanceof BackupError)) console.error(problem)
      const message = problem instanceof BackupError ? problem.message : 'This file could not be opened.'
      setError(message)
      return message
    }
  }, [])

  const here = summarize(data)
  const there = found && summarize(found.data)
  const isEmpty = isEmptyData(data)

  const dialog = (
    <ConfirmDialog
      open={Boolean(found)}
      title="Replace what is on this device?"
      action="Replace with the file"
      danger={!isEmpty}
      onCancel={() => setFound(null)}
      onConfirm={() => {
        dispatch({ type: 'replace', data: found.data })
        // The file saved here before holds other data. It is not replaced without asking.
        if (!demo) forgetPlace()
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
              <button type="button" className="text-button" onClick={() => save('apart')}>
                Save this device first
              </button>
            </p>
          )}
        </>
      )}
    </ConfirmDialog>
  )

  return { openFile, error, dialog }
}
