import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { version } from './package.json' with { type: 'json' }

/**
 * Browsers refuse module scripts in a page opened from disk, so the built page
 * loads one classic script instead. dist/index.html then works on a web server
 * and with a plain double-click.
 */
function openFromDisk() {
  return {
    name: 'open-from-disk',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replaceAll(/<script type="module" crossorigin/g, '<script defer').replaceAll(' crossorigin href', ' href'),
    },
  }
}

export default defineConfig({
  // Relative addresses, so the app runs from any folder of any site.
  base: './',

  // Shown in Profile > Get the app.
  define: { 'import.meta.env.APP_VERSION': JSON.stringify(version) },

  plugins: [
    react(),
    VitePWA({
      // main.jsx registers the service worker, and only where one can run.
      injectRegister: false,
      includeManifestIcons: false, // the patterns below already find them
      // Our own service worker, as it also answers presses on notifications.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        rollupFormat: 'iife', // a classic script, so it runs in every browser
      },
      manifest: {
        id: './',
        name: 'Just-Tracker',
        short_name: 'Just-Tracker',
        description: 'Goals for every day, week, month and year, kept on your own device.',
        theme_color: '#202022',
        background_color: '#171719',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // A long press on the app's icon.
        shortcuts: [
          { name: 'Today', url: './#/', icons: [{ src: 'shortcut-today.png', sizes: '96x96', type: 'image/png' }] },
          { name: 'Plan', url: './#/plan', icons: [{ src: 'shortcut-plan.png', sizes: '96x96', type: 'image/png' }] },
          {
            name: 'Week board',
            url: './#/plan?view=week',
            icons: [{ src: 'shortcut-week.png', sizes: '96x96', type: 'image/png' }],
          },
        ],
        // The installed app opens Just-Tracker files: from the computer's files,
        // or shared to it from the Files app on Android.
        file_handlers: [{ action: './', accept: { 'application/json': ['.json'] } }],
        launch_handler: { client_mode: 'focus-existing' },
        share_target: {
          action: './share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'file', accept: ['application/json', '.json'] }] },
        },
      },
    }),
    openFromDisk(),
  ],

  build: {
    // One stylesheet in the head. Without this the styles would travel inside
    // the script, and the page would be blank white until it runs.
    cssCodeSplit: false,
    rolldownOptions: { output: { format: 'iife' } },
  },

  // Fixed ports: saved data belongs to the exact address, port included.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },

  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    restoreMocks: true,
  },
})
