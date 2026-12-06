import { useSyncExternalStore } from 'react'
import type { CliActivity } from './terminalActivity'

// Ephemeral UI state: never saved in chat archives, operational logs or local storage.
const activity = new Map<string, { owner: symbol; state: CliActivity; ownedAt: number }>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

export function ownCliActivity(chatId: string) {
  const owner = Symbol(chatId)
  const ownedAt = Date.now()
  activity.set(chatId, { owner, state: 'unknown', ownedAt })
  emit()
  return {
    report(state: CliActivity) {
      const current = activity.get(chatId)
      if (current?.owner !== owner || current.state === state) return
      activity.set(chatId, { owner, state, ownedAt }); emit()
    },
    dispose() { if (activity.get(chatId)?.owner === owner) { activity.delete(chatId); emit() } },
  }
}
export const readCliActivity = (chatId: string): CliActivity => activity.get(chatId)?.state ?? 'unknown'
export const useCliActivity = (chatId: string) => useSyncExternalStore(subscribe, () => readCliActivity(chatId), () => 'unknown' as const)

/** A terminal that has only just been attached may still be starting its CLI; later silence means it reports no lifecycle. */
const CLI_STARTING_MS = 15_000
/** Live view of a chat's CLI for whoever types into it; absent while no terminal is observing that chat. */
export function observeCliActivity(chatId: string) {
  if (!activity.has(chatId)) return undefined
  return {
    activity: () => readCliActivity(chatId),
    starting: () => { const entry = activity.get(chatId); return entry?.state === 'unknown' && Date.now() - entry.ownedAt < CLI_STARTING_MS },
  }
}
