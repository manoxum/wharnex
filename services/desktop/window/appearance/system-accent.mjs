export function systemAccentColor(preferences) {
  try {
    const color = preferences.getAccentColor()
    return typeof color === 'string' && /^[0-9a-f]{8}$/i.test(color) ? `#${color.slice(0, 6)}` : undefined
  } catch { return undefined }
}

export function observeSystemAccent(preferences, windows) {
  if (!preferences) return () => {}
  const publish = () => {
    const accent = systemAccentColor(preferences)
    for (const state of windows.values()) {
      const window = state.window
      if (!window.isDestroyed() && !window.webContents.isDestroyed()) {
        window.webContents.send('wharnex:windows:system-accent', accent)
      }
    }
  }
  preferences.on('accent-color-changed', publish)
  return () => preferences.removeListener('accent-color-changed', publish)
}
