import { useCallback, useSyncExternalStore } from 'react'
type Listener = () => void
const listeners = new Map<string, Set<Listener>>()
const readiness = new Map<string, Set<Listener>>()
const publishReady = (chatId: string) => { for (const notify of readiness.get(chatId) || []) notify() }

/** Local human affordance only; there is no backend, model or generic IPC entry. */
export function requestCliQuestions(chatId: string) {
  for (const listener of listeners.get(chatId) || []) listener()
}
export function subscribeCliQuestions(chatId: string, listener: Listener) {
  const current = listeners.get(chatId) || new Set<Listener>()
  current.add(listener); listeners.set(chatId, current)
  publishReady(chatId)
  return () => { current.delete(listener); if (!current.size) listeners.delete(chatId); publishReady(chatId) }
}

export const requestCliCompaction = (chatId: string) => requestCliQuestions(`compact:${chatId}`)
export const subscribeCliCompaction = (chatId: string, listener: Listener) => subscribeCliQuestions(`compact:${chatId}`, listener)

export function useCliQuestionReady(chatId: string) {
  const subscribe = useCallback((notify: Listener) => {
    const current = readiness.get(chatId) || new Set<Listener>()
    current.add(notify); readiness.set(chatId, current)
    return () => { current.delete(notify); if (!current.size) readiness.delete(chatId) }
  }, [chatId])
  const snapshot = useCallback(() => Boolean(listeners.get(chatId)?.size), [chatId])
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
