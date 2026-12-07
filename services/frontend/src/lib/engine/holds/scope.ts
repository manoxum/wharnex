import type { CliEngine, CliHold } from '../contracts'
import type { CliUsage } from '../usage'

// Codex is read on demand; Claude's allowance arrives from its status line, which reports once a minute.
const LIVE_EVIDENCE_MS: Record<CliEngine, number> = { codex: 30_000, claude: 90_000 }
// A notice printed while a numeric reading says there is allowance left is not believed within this window.
const CONTRADICTION_MS = 10 * 60_000

/** Windows of a reading that still count: one whose reset already passed is not a statement about now. */
const openWindows = (usage: CliUsage, now: number) =>
  [usage.limits?.primary, usage.limits?.secondary].filter((item): item is NonNullable<typeof item> => Boolean(item) && (!item!.resetsAt || item!.resetsAt * 1000 > now))
/** A numeric reading of the account: the Codex app-server read, or Claude's dated status-line record. */
const trusted = (usage: CliUsage | undefined, engine: CliEngine, accountId: string): usage is CliUsage =>
  Boolean(usage && usage.engine === engine && usage.accountId === accountId && usage.limits && (usage.limitsSource === 'live' || engine === 'claude'))

/** True when a reading taken at or after `since` shows allowance left in every window. */
export function allowanceLeftSince(usage: CliUsage | undefined, engine: CliEngine, accountId: string, since: number, now = Date.now()) {
  if (!trusted(usage, engine, accountId)) return false
  const observed = usage.limitsObservedAt || usage.observedAt || 0
  const windows = openWindows(usage, now)
  return observed >= since && windows.length > 0 && windows.every((item) => item.usedPercent < 100)
}

/** A limit notice read from the terminal is only a stop when the account's own numbers do not contradict it. */
export const limitContradicted = (usage: CliUsage | undefined, engine: CliEngine, accountId: string, now = Date.now()) =>
  allowanceLeftSince(usage, engine, accountId, now - CONTRADICTION_MS, now)

/** A transferred transcript and its recorded rate limits are not the target account's allowance. */
export function cliHoldForAccount(hold: CliHold | undefined, engine: CliEngine, accountId = 'default', usage?: CliUsage): CliHold | undefined {
  if (!hold || hold.kind === 'paused') return hold
  if (hold.engine && hold.engine !== engine) return
  if (hold.accountId && hold.accountId !== accountId) return
  // Terminal text can only raise a hold; the account's numbers decide whether it still stands.
  if (allowanceLeftSince(usage, engine, accountId, hold.since)) return
  const live = trusted(usage, engine, accountId) && usage.limitsSource === 'live'
    && Date.now() - (usage.limitsObservedAt || 0) < LIVE_EVIDENCE_MS[engine]
  if (live) {
    const windows = openWindows(usage!, Date.now())
    if (windows.length && windows.every((item) => item.usedPercent < 100)) return
    if (windows.some((item) => item.usedPercent >= 100)) return hold
  }
  // Legacy holds have no trustworthy account ownership until a live read confirms exhaustion.
  return hold.engine === engine && hold.accountId === accountId ? hold : undefined
}
