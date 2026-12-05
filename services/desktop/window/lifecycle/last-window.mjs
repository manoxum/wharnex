// The close confirmation is shown once, for the last Wharnex window. Any other
// regular window closes directly. Transient surfaces (browser monitor, detached
// panels) and windows already destroyed never count as a remaining window.
export function isLastDesktopWindow(desktopWindows, windowState) {
  for (const other of desktopWindows.values()) {
    if (other === windowState || other.transientSurface) continue
    if (other.window?.isDestroyed?.()) continue
    return false
  }
  return true
}

export function requestLastDesktopWindowClose(windows, state, coordinator, event) {
  if (state.transientSurface || !isLastDesktopWindow(windows, state)) return false
  return coordinator.request(state, event)
}
