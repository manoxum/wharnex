import { accentForeground, syncAccentForeground } from './accentForeground'
import { desktopBridge } from '../../desktop/bridge/desktop'

const SYSTEM_ACCENT_EVENT = 'wharnex:system-accent'
export function currentSystemAccent() { return document.documentElement.style.getPropertyValue('--system-accent') || undefined }
export function subscribeSystemAccent(listener: () => void) {
  window.addEventListener(SYSTEM_ACCENT_EVENT, listener)
  return () => window.removeEventListener(SYSTEM_ACCENT_EVENT, listener)
}

export function applySystemAccent(color?: string) {
  const root = document.documentElement
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) {
    root.removeAttribute('data-system-accent')
    root.style.removeProperty('--system-accent')
    root.style.removeProperty('--system-accent-foreground')
    syncAccentForeground()
    window.dispatchEvent(new Event(SYSTEM_ACCENT_EVENT))
    return
  }

  root.style.setProperty('--system-accent', color)
  const channels = [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16))
  root.style.setProperty('--system-accent-foreground', accentForeground(channels))
  root.dataset.systemAccent = 'true'
  syncAccentForeground()
  window.dispatchEvent(new Event(SYSTEM_ACCENT_EVENT))
}

export function initializeSystemAccent() {
  const windows = desktopBridge()?.windows
  if (!windows) return () => {}
  let active = true
  let observed = false
  const unsubscribe = windows.onSystemAccent?.(color => {
    if (!active) return
    observed = true
    applySystemAccent(color)
  })
  void windows.info().then(info => {
    if (active && !observed) applySystemAccent(info.systemAccent)
  }).catch(() => {})
  return () => { active = false; unsubscribe?.() }
}
