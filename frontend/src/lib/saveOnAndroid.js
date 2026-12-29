// A page inside an Android app can't download. The app does it, in
// android/app/src/main/java/io/github/nelite1/justtracker/SaveFilePlugin.java

import { registerPlugin } from '@capacitor/core'

const SaveFile = registerPlugin('SaveFile')

const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    // "data:application/json;base64,eyJ2..." without the part before the comma.
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

/** Lets the user pick a place for the file. Gives back 'saved' or 'cancelled'. */
export async function saveOnAndroid(file) {
  const { saved } = await SaveFile.save({ name: file.name, type: file.type, data: await toBase64(file) })
  return saved ? 'saved' : 'cancelled'
}
