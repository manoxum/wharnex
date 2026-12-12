import { useEffect, useSyncExternalStore } from 'react'
import { readNativeSubagents, subagentMonitorAvailable } from '../subagents'
import type { WorkScope } from './types'
import { bindCliWork, failCliWork, readCliWork, receiveCliWork, subscribeCliWork } from './store'
export function useCliWork(scope: WorkScope) {
  return useSyncExternalStore((listener) => subscribeCliWork(scope, listener), () => readCliWork(scope), () => readCliWork(scope))
}
/** Resident CLI terminals observe their own structured native lifecycle, including background chats. */
export function useCliWorkObserver(scope: WorkScope, sessionId?: string) {
  const view = useCliWork(scope)
  const { chatId, engine, accountId = 'default' } = scope
  const registry = view.registry
  // Depend on the primitive fields the poll actually sends, never on the object's identity.
  const registryChatId = registry?.chatId, registryCycleId = registry?.cycleId
  const registryFileName = registry?.fileName, registryProjectPath = registry?.projectPath
  useEffect(() => {
    if (!sessionId || !/^[0-9a-f-]{36}$/i.test(sessionId) || !subagentMonitorAvailable()) return
    const owner = { chatId, engine, accountId }
    bindCliWork(owner, sessionId)
    let alive = true, pending = false
    const refresh = async () => {
      if (pending || document.visibilityState === 'hidden') return
      pending = true
      try {
        const result = await readNativeSubagents({ engine, accountId, sessionId, workOnly: true, ...(registryCycleId && registryChatId && registryFileName && registryProjectPath ? { taskRegistry: { chatId: registryChatId, cycleId: registryCycleId, fileName: registryFileName, projectPath: registryProjectPath } } : {}) })
        if (alive && result.work) receiveCliWork(owner, sessionId, result.work)
      } catch (failure) {
        if (alive) failCliWork(owner, sessionId, failure instanceof Error ? failure.message : 'Estado nativo indisponível.')
      } finally { pending = false }
    }
    void refresh()
    const timer = setInterval(() => void refresh(), 5000)
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh)
    return () => { alive = false; clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [chatId, engine, accountId, sessionId, registryChatId, registryCycleId, registryFileName, registryProjectPath])
  return view
}
