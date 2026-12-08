/** A project chooser has fixed geometry, independently of saved workspace placement. */
export function projectHomeWindowOptions({ recovery, surface, browserMonitor, restoringWorkspace }) {
  if (surface || browserMonitor || restoringWorkspace || recovery?.projects?.length) return undefined
  return { width: 720, height: 520, minWidth: 720, minHeight: 520, maxWidth: 720, maxHeight: 520, resizable: false, maximizable: false, fullscreenable: false }
}

/**
 * The chooser geometry is only valid until a project is opened. Lift every
 * lock so the window becomes an ordinary resizable, maximizable workspace
 * window; otherwise it stays stuck at the small fixed size.
 */
export function releaseProjectHomeWindow(win, { minSize, placement } = {}) {
  if (!win || win.isDestroyed()) return false
  // Linux keeps the native size lock while resizable=false, so unlock first.
  win.setResizable(true)
  win.setMaximizable(true)
  win.setFullScreenable(true)
  // 0,0 removes the maximum-size constraint.
  win.setMaximumSize(0, 0)
  if (minSize) win.setMinimumSize(minSize.width, minSize.height)
  if (placement?.width && placement?.height) win.setSize(placement.width, placement.height)
  if (Number.isFinite(placement?.x) && Number.isFinite(placement?.y)) win.setPosition(placement.x, placement.y)
  else win.center()
  if (placement?.maximized) win.maximize()
  return true
}

export function keepProjectChooserFixed(window) {
  // Some Linux window managers can maximize even with Electron's option disabled.
  const undoMaximize = () => window.unmaximize()
  const undoFullscreen = () => window.setFullScreen(false)
  window.on('maximize', undoMaximize)
  window.on('enter-full-screen', undoFullscreen)
  return () => {
    window.removeListener('maximize', undoMaximize)
    window.removeListener('enter-full-screen', undoFullscreen)
  }
}
