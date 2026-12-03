import { useEffect, useState } from 'react'
import { api, type CliUsageSnapshot } from '../../../lib/transport/http/api'
import type { CliEngine } from '../../../lib/engine'

export function useSessionUsage(sessionId: string, engine: CliEngine, account?: string, cliSessionId?: string, working?: boolean) {
  const key = JSON.stringify([sessionId, engine, account, cliSessionId])
  const [snapshot, setSnapshot] = useState<{ key: string; usage: CliUsageSnapshot | null }>({ key, usage: null })
  useEffect(() => {
    let alive = true, pending = false
    const load = async () => {
      if (pending) return
      pending = true
      try {
        const result = await api.cliUsage(sessionId, { engine, account, sessionId: cliSessionId })
        if (alive) setSnapshot({ key, usage: result.usage })
      } catch { /* A later poll can refresh the last valid context snapshot. */ }
      finally { pending = false }
    }
    void load()
    const refreshVisible = () => { if (document.visibilityState === 'visible') void load() }
    window.addEventListener('focus', refreshVisible)
    document.addEventListener('visibilitychange', refreshVisible)
    const timer = window.setInterval(() => void load(), working ? 5000 : 15000)
    return () => {
      alive = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshVisible)
      document.removeEventListener('visibilitychange', refreshVisible)
    }
  }, [key, sessionId, engine, account, cliSessionId, working])
  return snapshot.key === key ? snapshot.usage : null
}
