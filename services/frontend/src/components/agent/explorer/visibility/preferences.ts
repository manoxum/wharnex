import { useSyncExternalStore } from 'react'

const generatedFolders = ['dist', 'build', 'coverage', '.next', '.vite']
const eventName = 'wharnex:explorer-visibility'
const key = (project: string) => `wharnex.explorer.visibility:${project}`
function snapshot(project: string) {
  try { return localStorage.getItem(key(project)) === 'true' } catch { return false }
}
function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener)
  window.addEventListener('storage', listener)
  return () => { window.removeEventListener(eventName, listener); window.removeEventListener('storage', listener) }
}
export function useExplorerVisibility(project: string) {
  const enabled = useSyncExternalStore(subscribe, () => snapshot(project))
  const toggle = () => {
    try { localStorage.setItem(key(project), String(!enabled)) } catch { return }
    window.dispatchEvent(new Event(eventName))
  }
  return { enabled, signature: enabled ? generatedFolders.join(',') : '', toggle }
}
