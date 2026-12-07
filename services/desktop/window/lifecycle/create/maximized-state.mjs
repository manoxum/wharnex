export function observeWindowMaximized(window) {
  const publish = () => {
    if (window.isDestroyed() || window.webContents.isDestroyed()) return
    window.webContents.send('wharnex:windows:maximized', window.isMaximized())
  }
  window.on('maximize', publish)
  window.on('unmaximize', publish)
}
