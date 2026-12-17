// The service worker: everything that also works while no window is open.
// It keeps the app for use without internet, receives a file shared to the app,
// and answers when a notification is pressed.

import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { createBrowserStorage } from './data/storage.js'
import { changeDevice } from './reminders/device.js'
import { press } from './reminders/press.js'
import { oneAtATime, wakeNow } from './reminders/wake.js'

// ---- Without internet ------------------------------------------------------

// A new version takes over at once instead of waiting until every window of the
// app has been closed. main.jsx tells the user or reloads.
self.skipWaiting()
clientsClaim()
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')))

// ---- A file shared to the app ----------------------------------------------

// On Android: Files > Share > Just-Tracker. The browser posts the file here. It
// is kept for a moment, and src/shell/FileInbox.jsx opens it.
async function receiveFile(request) {
  const file = (await request.formData()).get('file')
  if (file && typeof file !== 'string') {
    const cache = await caches.open('just-tracker-shared')
    await cache.put('file', new Response(file, { headers: { 'content-type': 'application/json' } }))
  }
  return Response.redirect(new URL('./?shared', self.registration.scope).href, 303)
}

self.addEventListener('fetch', (event) => {
  const { pathname } = new URL(event.request.url)
  if (event.request.method === 'POST' && pathname.endsWith('/share-target')) {
    event.respondWith(receiveFile(event.request))
  }
})

// ---- Notifications ---------------------------------------------------------

const { registration } = self
const storage = createBrowserStorage()

/** Brings the app to the front, or opens it, at one of its pages. */
async function open(page) {
  const windows = await self.clients.matchAll({ type: 'window' })
  const window = windows.find(({ url }) => !new URL(url).searchParams.has('demo'))
  if (!window) return self.clients.openWindow(`./${page}`)
  // Reminders.jsx goes to the page, so nothing has to load again.
  window.postMessage({ open: page })
  return window.focus()
}

self.addEventListener('notificationclick', (event) => {
  const { notification, action } = event
  const { kind, to = '#/check' } = notification.data ?? {}
  if (action) {
    event.waitUntil(press({ registration, storage, notification, action }))
    return
  }
  // The Today notification stays until it is swiped away.
  if (kind !== 'today') notification.close()
  event.waitUntil(open(to))
})

self.addEventListener('notificationclose', (event) => {
  const { kind, day } = event.notification.data ?? {}
  if (kind === 'today') event.waitUntil(changeDevice({ away: day }))
})

// Some browsers wake an installed app now and then, at times they choose.
self.addEventListener('periodicsync', (event) => {
  const wake = async () => wakeNow({ registration, data: await storage.load() })
  event.waitUntil(oneAtATime(wake))
})
