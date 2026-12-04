import type { CliEngine } from '../contracts'
import type { CliUsage } from '../consumption/usage'
import { readCliUsage, cliUsageAvailable } from '../consumption/usage'
import { loadCliAccounts } from './registry'
import { loadCliDefaultAccount } from './sync'

const key = (engine: CliEngine) => `wharnex.${engine}.account-priorities.v1`
export function accountPriorities(engine: CliEngine) {
  const accounts = loadCliAccounts(engine).map(({ id }) => id)
  let stored: string[] = []
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key(engine)) || '[]')
    if (Array.isArray(parsed)) stored = parsed.filter((id): id is string => typeof id === 'string')
  } catch { /* Migrate the former preferred account to first priority. */ }
  return [...new Set([...stored, loadCliDefaultAccount(engine), ...accounts])].filter((id) => accounts.includes(id))
}
export function saveAccountPriorities(engine: CliEngine, ids: string[]) {
  const known = new Set(loadCliAccounts(engine).map(({ id }) => id))
  localStorage.setItem(key(engine), JSON.stringify([...new Set(ids)].filter((id) => known.has(id))))
  window.dispatchEvent(new Event('wharnex-cli-account-labels'))
}
export function eligibleAccount(usage: CliUsage, now = Date.now(), maxAgeMs = 300000) {
  if (!usage.loggedIn || !usage.limitsObservedAt || now - usage.limitsObservedAt > maxAgeMs || usage.limitsObservedAt > now) return false
  const windows = [usage.limits?.primary, usage.limits?.secondary].filter((window) => window && (!window.resetsAt || window.resetsAt * 1000 > now))
  const weekly = windows.find((window) => window?.windowMinutes === 10080)
  return Boolean(weekly && weekly.usedPercent <= 95 && windows.every((window) => window!.usedPercent < 100))
}
export async function selectPriorityAccount(engine: CliEngine, exclude?: string,
  read = readCliUsage, maxAgeMs = 300000): Promise<string | undefined> {
  if (!cliUsageAvailable()) return exclude ? undefined : loadCliDefaultAccount(engine)
  const ids = accountPriorities(engine).filter((id) => id !== exclude)
  const usage = await Promise.allSettled(ids.map((id) => read(engine, id)))
  return ids.find((_, index) => {
    const result = usage[index]
    return result.status === 'fulfilled' && eligibleAccount(result.value, Date.now(), maxAgeMs)
  })
}

/** A reading older than this cannot prove exhaustion: the quota file is only rewritten by a running session. */
const FRESH_MS = 300000
/**
 * Account for a brand-new chat. Fresh and dated readings with headroom win; a dated reading that shows
 * exhaustion (e.g. from before a plan upgrade) or no reading at all must not block the chat, so a signed-in
 * account is still chosen and the CLI itself reports any real limit. Fresh exhaustion stays excluded.
 */
export async function selectNewChatAccount(engine: CliEngine, read = readCliUsage): Promise<string | undefined> {
  const strict = await selectPriorityAccount(engine, undefined, read)
  if (strict || !cliUsageAvailable()) return strict
  const ids = accountPriorities(engine)
  const usage = await Promise.allSettled(ids.map((id) => read(engine, id)))
  const now = Date.now()
  const dated = (u: CliUsage) => !u.limitsObservedAt || now - u.limitsObservedAt > FRESH_MS
  return ids.find((_, i) => { const r = usage[i]; return r.status === 'fulfilled' && eligibleAccount(r.value, now, Infinity) })
    ?? ids.find((_, i) => { const r = usage[i]; return r.status === 'fulfilled' && r.value.loggedIn && dated(r.value) })
}
