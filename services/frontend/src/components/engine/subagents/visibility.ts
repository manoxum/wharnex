import { useCallback, useEffect, useState } from 'react'
import type { NativeSubagent } from '../../../lib/engine/subagents'

/** Um agente terminado (concluído, interrompido ou falhado) deixa de ocupar a lista passado este tempo; os que trabalham nunca saem. */
export const FINISHED_RETENTION_MS = 30 * 60 * 1000
const finished = (agent: NativeSubagent) => agent.state === 'completed' || agent.state === 'stopped' || agent.state === 'failed'

/**
 * Separa o que se mostra do que se oculta, sem apagar nada do histórico nativo da CLI: os que trabalham e os de estado
 * desconhecido ficam sempre; os terminados saem se o utilizador os limpou ou se terminaram há mais de `FINISHED_RETENTION_MS`.
 */
export function splitSubagents(agents: NativeSubagent[], dismissed: ReadonlySet<string>, now = Date.now()): { visible: NativeSubagent[]; hidden: NativeSubagent[] } {
  const visible: NativeSubagent[] = [], hidden: NativeSubagent[] = []
  for (const agent of agents) {
    const at = Date.parse(agent.updatedAt)
    const stale = finished(agent) && Number.isFinite(at) && now - at > FINISHED_RETENTION_MS
    ;(finished(agent) && (dismissed.has(agent.id) || stale) ? hidden : visible).push(agent)
  }
  return { visible, hidden }
}

const storageKey = (sessionId: string) => `whx.subagents.dismissed.${sessionId}`
const read = (sessionId?: string): string[] => {
  if (!sessionId) return []
  try { const raw = JSON.parse(localStorage.getItem(storageKey(sessionId)) || '[]'); return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string').slice(-200) : [] } catch { return [] }
}

/** Os subagentes limpos pelo utilizador nesta sessão, lembrados neste dispositivo (só identificadores; no máximo 200). */
export function useDismissedSubagents(sessionId?: string) {
  const [ids, setIds] = useState<string[]>(() => read(sessionId))
  useEffect(() => { setIds(read(sessionId)) }, [sessionId])
  const dismiss = useCallback((more: string[]) => {
    if (!sessionId || !more.length) return
    setIds((current) => {
      const next = [...new Set([...current, ...more])].slice(-200)
      try { localStorage.setItem(storageKey(sessionId), JSON.stringify(next)) } catch { /* só nesta sessão do ecrã */ }
      return next
    })
  }, [sessionId])
  const restore = useCallback(() => {
    if (!sessionId) return
    try { localStorage.removeItem(storageKey(sessionId)) } catch { /* idem */ }
    setIds([])
  }, [sessionId])
  return { dismissed: new Set(ids), dismiss, restore }
}
