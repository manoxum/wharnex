import { cliUsageAvailable, readCliUsage, type CliUsage } from '../usage'
import type { CliEngine } from '../contracts'

type Snapshot = { usage?: CliUsage; error?: string }
type Entry = { engine: CliEngine; account: string; snapshot: Snapshot; listeners: Map<() => void, number>; pending?: Promise<CliUsage>; timer?: ReturnType<typeof setTimeout>; at: number }
const entries = new Map<string, Entry>()
const key = (engine: CliEngine, account: string) => `${engine}:${account}`
function entry(engine: CliEngine, account: string) {
  const id = key(engine, account)
  let current = entries.get(id)
  if (!current) {
    current = { engine, account, snapshot: {}, listeners: new Map(), at: 0 }
    entries.set(id, current)
  }
  return current
}
function schedule(current: Entry) {
  clearTimeout(current.timer)
  if (!current.listeners.size) return
  current.timer = setTimeout(() => { void refreshCliAccountUsage(current.engine, current.account).catch(() => undefined) },
    Math.min(...current.listeners.values()))
}

/** One request per engine/account, shared by all mounted meters and account rows. */
export function refreshCliAccountUsage(engine: CliEngine, account: string) {
  const current = entry(engine, account)
  if (current.pending) return current.pending
  clearTimeout(current.timer)
  current.pending = readCliUsage(engine, account).then((usage) => {
    current.snapshot = { usage }; current.at = Date.now()
    return usage
  }, (reason: unknown) => {
    current.snapshot = { ...current.snapshot, error: reason instanceof Error ? reason.message : 'Não foi possível atualizar o consumo.' }
    throw reason
  }).finally(() => {
    current.pending = undefined
    for (const notify of current.listeners.keys()) notify()
    schedule(current)
    if (!current.listeners.size && entries.get(key(engine, account)) === current) entries.delete(key(engine, account))
  })
  return current.pending
}

export function subscribeCliAccountUsage(engine: CliEngine, account: string, interval: number, notify: () => void) {
  if (!cliUsageAvailable()) return () => undefined
  const current = entry(engine, account)
  current.listeners.set(notify, interval)
  if (!current.at || Date.now() - current.at >= interval) void refreshCliAccountUsage(engine, account).catch(() => undefined)
  else schedule(current)
  const onFocus = () => { if (document.visibilityState !== 'hidden') void refreshCliAccountUsage(engine, account).catch(() => undefined) }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onFocus)
  return () => {
    window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus)
    current.listeners.delete(notify)
    if (!current.listeners.size) {
      clearTimeout(current.timer)
      if (!current.pending && entries.get(key(engine, account)) === current) entries.delete(key(engine, account))
    } else schedule(current)
  }
}
const EMPTY: Snapshot = {}
export const cliAccountUsageSnapshot = (engine: CliEngine, account: string) => entries.get(key(engine, account))?.snapshot || EMPTY
