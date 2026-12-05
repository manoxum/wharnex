import { useSyncExternalStore } from 'react'

let target: HTMLElement | null = null
const listeners = new Set<() => void>()
export function registerStatusOutlet(next: HTMLElement | null) {
  if (target === next) return
  target = next
  listeners.forEach(listener => listener())
}
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
export function useStatusOutlet() { return useSyncExternalStore(subscribe, () => target, () => null) }
