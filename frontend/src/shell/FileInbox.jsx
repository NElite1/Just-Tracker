import { useEffect } from 'react'
import { useOpenFile } from '../sections/profile/OpenFile.jsx'
import { useToast } from '../ui/useToast.js'

// Where public/share-target.js leaves a file shared to the app.
const SHARED = 'just-tracker-shared'

/**
 * Files that come from outside the app: a .json opened with the installed app
 * on a computer, or shared to it from the Files app on Android. Both open the
 * same way as Profile > Open file.
 */
export function FileInbox({ onOpened }) {
  const { openFile, dialog } = useOpenFile(onOpened)
  const toast = useToast()

  useEffect(() => {
    const open = async (file) => {
      const problem = await openFile(file)
      if (problem) toast({ text: problem })
    }

    window.launchQueue?.setConsumer(async ({ files }) => {
      if (files?.length) open(await files[0].getFile())
    })

    const address = new URL(window.location.href)
    if (!address.searchParams.has('shared') || !('caches' in window)) return
    address.searchParams.delete('shared')
    window.history.replaceState(null, '', address)
    caches.open(SHARED).then(async (cache) => {
      const found = await cache.match('file')
      if (!found) return
      await cache.delete('file')
      open(new File([await found.text()], 'shared.json', { type: 'application/json' }))
    })
  }, [openFile, toast])

  return dialog
}
