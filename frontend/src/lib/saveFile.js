import { platform } from '../shell/platform.js'
import { saveOnAndroid } from './saveOnAndroid.js'

/**
 * Gives a file to the user. The Android and desktop apps ask where to put it. On a phone or tablet that can share files, the share
 * sheet opens: save to Files, a cloud drive, or send it to someone. Elsewhere
 * the file downloads. Gives back 'saved', or 'cancelled' when the share sheet
 * or that question was closed without choosing.
 */
export async function saveFile(file, title) {
  if (platform() === 'android') return saveOnAndroid(file)
  if (platform() === 'desktop') return saveOnDesktop(file)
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

async function saveOnDesktop(file) {
  let place
  try {
    place = await window.showSaveFilePicker({ suggestedName: file.name })
  } catch (error) {
    if (error.name === 'AbortError') return 'cancelled'
    throw error
  }
  const writable = await place.createWritable()
  await writable.write(file)
  await writable.close()
  return 'saved'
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
