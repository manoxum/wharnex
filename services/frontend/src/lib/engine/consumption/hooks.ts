import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { CliEngine } from '../contracts'
import { cliUsageAvailable, type CliUsage } from '../usage'
import { cliAccountUsageSnapshot, subscribeCliAccountUsage, refreshCliAccountUsage } from './store'

export function useCliAccountUsage(engine: CliEngine, account: string, working = false) {
  const subscribe = useCallback((notify: () => void) => subscribeCliAccountUsage(engine, account, 5000, notify), [engine, account])
  useEffect(() => {
    if (cliUsageAvailable()) void refreshCliAccountUsage(engine, account).catch(() => undefined)
  }, [engine, account, working])
  const snapshot = useCallback(() => cliAccountUsageSnapshot(engine, account), [engine, account])
  return useSyncExternalStore(subscribe, snapshot, snapshot).usage
}

export function useCliUsageCatalog(engine: CliEngine, ids: string[], active?: string) {
  const signature = JSON.stringify(ids)
  const [catalog, setCatalog] = useState<{ engine: CliEngine; usage: Record<string, CliUsage>; errors: Record<string, string> }>({ engine, usage: {}, errors: {} })
  useEffect(() => {
    const accountIds: string[] = JSON.parse(signature)
    const update = () => {
      const usage: Record<string, CliUsage> = {}, errors: Record<string, string> = {}
      for (const id of accountIds) {
        const snapshot = cliAccountUsageSnapshot(engine, id)
        if (snapshot.usage) usage[id] = snapshot.usage
        if (snapshot.error) errors[id] = snapshot.error
      }
      setCatalog({ engine, usage, errors })
    }
    const unsubscribe = accountIds.map((id) => subscribeCliAccountUsage(engine, id, id === active ? 5000 : 20000, update))
    update()
    return () => { unsubscribe.forEach((stop) => stop()) }
  }, [engine, signature, active])
  return catalog.engine === engine ? catalog : { engine, usage: {}, errors: {} }
}
