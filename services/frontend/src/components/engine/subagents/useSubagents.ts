import { useEffect, useRef, useState } from 'react'
import type { CliEngine } from '../../../lib/engine'
import { readNativeSubagents, subagentMonitorAvailable, type NativeSubagentSnapshot } from '../../../lib/engine/subagents'

export function useSubagents({ engine, accountId, sessionId, agentId, expanded }: {
  engine: CliEngine; accountId: string; sessionId?: string; agentId?: string; expanded: boolean
}) {
  const inFlight = useRef(false)
  const scope = `${engine}:${accountId}:${sessionId || ''}`
  const [snapshot, setSnapshot] = useState<{ scope: string; data?: NativeSubagentSnapshot; error?: string }>({ scope })
  const available = subagentMonitorAvailable()
  useEffect(() => {
    if (!available || !sessionId || !/^[0-9a-f-]{36}$/i.test(sessionId)) return
    let alive = true
    const refresh = async () => {
      if (inFlight.current || document.visibilityState === 'hidden') return
      inFlight.current = true
      try {
        const data = await readNativeSubagents({ engine, accountId, sessionId, ...(agentId ? { agentId } : {}) })
        if (alive) setSnapshot({ scope, data })
      } catch (failure) {
        if (alive) setSnapshot((current) => ({ scope, data: current.scope === scope ? current.data : undefined,
          error: failure instanceof Error ? failure.message : 'Não foi possível atualizar os subagentes.' }))
      } finally { inFlight.current = false }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), expanded ? 2000 : 5000)
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh)
    return () => { alive = false; clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [scope, available, engine, accountId, sessionId, agentId, expanded])
  return { available, ...(snapshot.scope === scope ? snapshot : {}), waiting: !sessionId || !/^[0-9a-f-]{36}$/i.test(sessionId) }
}
