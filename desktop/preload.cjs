// The one thing the page may ask of the app: to come to the front, when a
// notification is pressed.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', { show: () => ipcRenderer.send('show') })
