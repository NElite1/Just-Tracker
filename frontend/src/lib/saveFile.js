/**
 * Gives a file to the user. On a phone or tablet that can share files, the share
 * sheet opens: save to Files, a cloud drive, or send it to someone. Elsewhere
 * the file downloads. Gives back 'saved', or 'cancelled' when the share sheet
 * was closed without choosing.
 */
export async function saveFile(file, title) {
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

function download(file) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // The download has its own copy by then.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
