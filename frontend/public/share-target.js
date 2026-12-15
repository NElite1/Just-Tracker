// Added to the service worker. When a Just-Tracker file is shared to the
// installed app (Android: Files > Share > Just-Tracker), the browser posts it
// here. It is kept for a moment, and the app opens it from src/shell/FileInbox.jsx.

self.addEventListener('fetch', (event) => {
  const address = new URL(event.request.url)
  if (event.request.method !== 'POST' || !address.pathname.endsWith('/share-target')) return

  event.respondWith(
    (async () => {
      const form = await event.request.formData()
      const file = form.get('file')
      if (file && typeof file !== 'string') {
        const cache = await caches.open('just-tracker-shared')
        await cache.put('file', new Response(file, { headers: { 'content-type': 'application/json' } }))
      }
      return Response.redirect(new URL('./?shared', self.registration.scope).href, 303)
    })(),
  )
})
