import { readLinuxAccent } from './linux-accent.mjs'
import { observeLinuxAccent } from './linux-accent-monitor.mjs'

export function systemAccentColor(preferences) {
  try {
    const color = preferences.getAccentColor()
    return typeof color === 'string' && /^[0-9a-f]{8}$/i.test(color) && color.slice(6).toLowerCase() !== '00' ? `#${color.slice(0, 6)}` : undefined
  } catch { return undefined }
}

// Share reads across window snapshots and the observer. Invalidating during
// a read keeps its result from refreshing the cache after a newer signal.
let portalRead
function cachedPortalAccent() {
  if (portalRead && Date.now() < portalRead.expires) return portalRead.color
  const entry = { expires: Infinity, color: readLinuxAccent() }
  portalRead = entry
  void entry.color.then(() => { entry.expires = Date.now() + 15_000 }, () => { entry.expires = 0 })
  return entry.color
}

export async function readSystemAccent(preferences, { platform = process.platform, linux = cachedPortalAccent } = {}) {
  if (platform === 'linux') {
    const portal = await linux()
    if (portal) return portal
  }
  return systemAccentColor(preferences)
}

export function observeSystemAccent(preferences, windows, {
  app, nativeTheme, timers = globalThis, platform = process.platform,
  read = () => readSystemAccent(preferences, { platform }), monitorLinux = observeLinuxAccent,
} = {}) {
  if (!preferences) return () => {}
  let stopped = false
  let previous = Symbol('unobserved')
  let reading = false
  let requested = false
  const publish = async () => {
    if (stopped) return
    if (reading) { requested = true; return }
    reading = true
    let accent
    try { accent = await read() } catch { accent = undefined }
    reading = false
    if (stopped) return
    if (requested) {
      requested = false
      return publish()
    }
    if (accent === previous) return
    previous = accent
    for (const state of windows.values()) {
      const window = state.window
      if (!window.isDestroyed() && !window.webContents.isDestroyed()) {
        try { window.webContents.send('wharnex:windows:system-accent', accent) } catch { /* Window closed during publication. */ }
      }
    }
  }
  const refresh = () => {
    if (platform === 'linux') portalRead = undefined
    return publish()
  }
  const stopMonitor = platform === 'linux' ? monitorLinux(refresh) : undefined
  preferences.on?.('accent-color-changed', refresh)
  nativeTheme?.on?.('updated', refresh)
  app?.on?.('browser-window-focus', refresh)
  const timer = timers.setInterval(refresh, platform === 'darwin' ? 1_000 : 15_000)
  timer?.unref?.()
  const stop = () => {
    if (stopped) return
    stopped = true
    stopMonitor?.()
    timers.clearInterval(timer)
    preferences.removeListener?.('accent-color-changed', refresh)
    nativeTheme?.removeListener?.('updated', refresh)
    app?.removeListener?.('browser-window-focus', refresh)
    app?.removeListener?.('will-quit', stop)
  }
  app?.once?.('will-quit', stop)
  return stop
}
