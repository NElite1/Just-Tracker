import '@fontsource-variable/onest/wght.css'
import './styles/tokens.css'
import './styles/base.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { createDemoData } from './data/demo.js'
import { createBrowserStorage, createMemoryStorage } from './data/storage.js'
import { StoreProvider } from './data/StoreProvider.jsx'
import { todayKey } from './lib/dates.js'
import { routes } from './routes.jsx'
import { listenForInstall } from './shell/install.js'
import { isNative } from './shell/platform.js'
import { markUpdateReady } from './shell/update.js'

// Before anything else: the browser says only once that the app can be installed.
listenForInstall()

const demo = new URLSearchParams(window.location.search).has('demo')
const storage = demo ? createMemoryStorage(createDemoData(todayKey())) : createBrowserStorage()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider storage={storage} demo={demo}>
      <RouterProvider router={createHashRouter(routes)} />
    </StoreProvider>
  </StrictMode>,
)

// Makes the app open without a network. Not while developing, where it would
// serve old files, not from disk, where browsers don't allow it, and not in the
// Android and desktop apps, which carry all files with them.
if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  const { serviceWorker } = navigator
  const isUpdate = Boolean(serviceWorker.controller)
  serviceWorker.addEventListener('controllerchange', () => {
    // A new version has just arrived. Show it now if nothing was touched yet,
    // otherwise say so, and the user reloads when it suits them.
    if (!isUpdate) return
    if (navigator.userActivation?.hasBeenActive) markUpdateReady()
    else window.location.reload()
  })
  window.addEventListener('load', () => {
    serviceWorker.register('./sw.js').catch((error) => console.warn('Offline use is not available', error))
  })
}
