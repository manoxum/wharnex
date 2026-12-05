import { useSyncExternalStore } from 'react'

const key = 'whx.navigation.collapsed'
const eventName = 'wharnex:navigation-width'
function snapshot() { try { return localStorage.getItem(key) === 'true' } catch { return false } }
function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener)
  window.addEventListener('storage', listener)
  return () => { window.removeEventListener(eventName, listener); window.removeEventListener('storage', listener) }
}

/** Navigation width is independent of tool placement, pane visibility and resident sessions. */
export function useNavigationWidth() {
  const collapsed = useSyncExternalStore(subscribe, snapshot, () => false)
  const toggle = () => {
    try { localStorage.setItem(key, String(!collapsed)) } catch { return }
    window.dispatchEvent(new Event(eventName))
  }
  return { collapsed, toggle }
}
