import { readFileSync } from 'node:fs'

// One version for the web app and all apps.
const { version } = JSON.parse(readFileSync(new URL('../frontend/package.json', import.meta.url), 'utf8'))

export default {
  appId: 'io.github.nelite1.justtracker',
  productName: 'Just-Tracker',
  extraMetadata: { version },
  files: ['main.js', 'preload.cjs', 'icons/512x512.png'],
  extraResources: [{ from: '../frontend/dist', to: 'web' }],
  electronLanguages: ['en-US'],
  // The website links to these names, so they carry no version.
  win: { target: 'nsis', icon: 'icons/512x512.png' },
  nsis: { artifactName: 'Just-Tracker-Setup.${ext}' }, // for one person, so no administrator is needed
  linux: { target: 'deb', category: 'Utility', icon: 'icons', syncDesktopName: true },
  deb: { artifactName: 'Just-Tracker.${ext}' },
}
