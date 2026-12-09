const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('wharnexSetup', {
  init: () => ipcRenderer.invoke('setup:init'),
  validate: (values) => ipcRenderer.invoke('setup:validate', values),
  diagnose: (values) => ipcRenderer.invoke('setup:diagnose', values),
  save: (values) => ipcRenderer.invoke('setup:save', values),
  onProgress: (cb) => ipcRenderer.on('setup:progress', (_e, msg) => cb(msg)),
});
