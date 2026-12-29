// The Windows and Linux app: one window with the web app from the frontend
// folder. All its files are inside the app, so it opens without internet.

import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, session, shell } from 'electron'
import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

// Saved data belongs to this address. Changing it would leave everyone's goals behind.
const HOME = 'app://just-tracker/'
const PAGES = app.isPackaged
  ? join(process.resourcesPath, 'web')
  : join(import.meta.dirname, '..', 'frontend', 'dist')

// What the app uses. Everything else a page could ask for is refused.
const ALLOWED = new Set([
  'notifications',
  'media', // the camera, for the QR codes of a sync
  'fileSystem', // only files the user picked: saving, and keeping one file up to date
  'persistent-storage',
  'screen-wake-lock',
  'clipboard-sanitized-write',
])

let window = null

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

/** Hands out the files of the web app, and nothing outside its folder. */
function servePages(request) {
  const { host, pathname } = new URL(request.url)
  const file = normalize(join(PAGES, pathname === '/' ? 'index.html' : decodeURIComponent(pathname)))
  if (host !== 'just-tracker' || !file.startsWith(PAGES + sep)) return new Response(null, { status: 404 })
  return net.fetch(pathToFileURL(file).href).catch(() => new Response(null, { status: 404 }))
}

function limitPermissions() {
  const isAllowed = (permission, address) => ALLOWED.has(permission) && Boolean(address?.startsWith(HOME.slice(0, -1)))
  session.defaultSession.setPermissionCheckHandler((_, permission, origin) => isAllowed(permission, origin))
  session.defaultSession.setPermissionRequestHandler((contents, permission, answer) =>
    answer(isAllowed(permission, contents.getURL())),
  )
}

/** Links to websites open in the browser. The window itself never leaves the app. */
function keepInside(contents) {
  const openOutside = (url) => {
    if (url.startsWith('https://')) shell.openExternal(url)
  }
  contents.setWindowOpenHandler(({ url }) => {
    openOutside(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', (event, url) => {
    if (url.startsWith(HOME)) return
    event.preventDefault()
    openOutside(url)
  })
  // A form with changes that are not saved. A browser asks by itself, here the app has to.
  contents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(window, {
      type: 'question',
      message: 'Leave without saving?',
      detail: 'What you typed in the form is not saved yet.',
      buttons: ['Stay', 'Leave'],
      defaultId: 0,
      cancelId: 0,
    })
    if (choice === 1) event.preventDefault() // goes on closing
  })
}

function openWindow() {
  window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 360,
    minHeight: 480,
    backgroundColor: '#202022',
    icon: join(import.meta.dirname, 'icons', '512x512.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: join(import.meta.dirname, 'preload.cjs') },
  })
  keepInside(window.webContents)
  window.on('closed', () => (window = null))
  window.loadURL(HOME)
}

function showWindow() {
  if (!window) return
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

// Hidden until Alt is pressed. It keeps the usual keys working, such as Ctrl and + for larger text.
const menu = Menu.buildFromTemplate([
  { role: 'editMenu' },
  {
    label: 'View',
    submenu: [
      { role: 'reload' },
      { type: 'separator' },
      { role: 'zoomIn' },
      { role: 'zoomOut' },
      { role: 'resetZoom' },
      { type: 'separator' },
      { role: 'togglefullscreen' },
      { role: 'toggleDevTools' },
    ],
  },
])

// Two copies would write to the same data, so a second start only shows the first.
if (app.requestSingleInstanceLock()) {
  app.setAppUserModelId('io.github.nelite1.justtracker') // the sender of notifications on Windows
  app.on('second-instance', showWindow)
  app.on('window-all-closed', () => app.quit())
  ipcMain.on('show', showWindow)
  app.whenReady().then(() => {
    Menu.setApplicationMenu(menu)
    protocol.handle('app', servePages)
    limitPermissions()
    openWindow()
  })
} else {
  app.quit()
}
