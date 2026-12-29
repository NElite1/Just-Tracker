import { platform } from '../shell/platform.js'
import { saveOnAndroid } from './saveOnAndroid.js'

/**
 * Gives a file to the user. The Android and desktop apps ask where to put it. On
 * a phone or tablet that can share files, the share sheet opens: save to Files,
 * a cloud drive, or send it to someone. Elsewhere the file downloads. Gives back
 * 'saved', or 'cancelled' when the share sheet or that question was closed
 * without choosing.
 */
export async function saveFile(file, title) {
  if (platform() === 'android') return (await saveOnAndroid(file)) ? 'saved' : 'cancelled'
  if (platform() === 'desktop') return (await saveToPicked(file)) ? 'saved' : 'cancelled'
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'saved'
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled'
      // Sharing was refused for another reason: a download still works.
    }
  }
  download(file)
  return 'saved'
}

/** Whether the page may write to a file the user picked: the desktop app, and Chrome and Edge on a computer. */
export const canPickFile = () =>
  typeof window.showSaveFilePicker === 'function' &&
  (platform() === 'desktop' || !window.matchMedia('(pointer: coarse)').matches)

/** Lets the user pick a place and writes the file there. Gives back the place, or null if they backed out. */
export async function saveToPicked(file) {
  let place
  try {
    place = await window.showSaveFilePicker({ suggestedName: file.name })
  } catch (error) {
    if (error.name === 'AbortError') return null
    throw error
  }
  await writeTo(place, file)
  return place
}

/** The older content stays until the new one is complete, so a failure leaves the file as it was. */
export async function writeTo(place, content) {
  const writable = await place.createWritable()
  await writable.write(content)
  await writable.close()
}

function download(file) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // The download has its own copy by then.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
