import { useSyncExternalStore } from 'react'
import type { CliActivity } from './terminalActivity'

// Ephemeral UI state: never saved in chat archives, operational logs or local storage.
const activity = new Map<string, { owner: symbol; state: CliActivity }>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

export function ownCliActivity(chatId: string) {
  const owner = Symbol(chatId)
  activity.set(chatId, { owner, state: 'unknown' })
  emit()
  return {
    report(state: CliActivity) {
      const current = activity.get(chatId)
      if (current?.owner !== owner || current.state === state) return
      activity.set(chatId, { owner, state }); emit()
    },
    dispose() { if (activity.get(chatId)?.owner === owner) { activity.delete(chatId); emit() } },
  }
}
export const readCliActivity = (chatId: string): CliActivity => activity.get(chatId)?.state ?? 'unknown'
export const useCliActivity = (chatId: string) => useSyncExternalStore(subscribe, () => readCliActivity(chatId), () => 'unknown' as const)
