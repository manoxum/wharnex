import type { CliEngine, CliHold } from '../contracts'
import type { CliUsage } from '../usage'

// Codex is read on demand; Claude's allowance arrives from its status line, which reports once a minute.
const LIVE_EVIDENCE_MS: Record<CliEngine, number> = { codex: 30_000, claude: 90_000 }

/** A transferred transcript and its recorded rate limits are not the target account's allowance. */
export function cliHoldForAccount(hold: CliHold | undefined, engine: CliEngine, accountId = 'default', usage?: CliUsage): CliHold | undefined {
  if (!hold || hold.kind === 'paused') return hold
  if (hold.engine && hold.engine !== engine) return
  if (hold.accountId && hold.accountId !== accountId) return
  const live = usage?.engine === engine && usage.accountId === accountId && usage.limitsSource === 'live'
    && Date.now() - (usage.limitsObservedAt || 0) < LIVE_EVIDENCE_MS[engine] && usage.limits
  if (live) {
    const windows = [live.primary, live.secondary].filter((item) => item && (!item.resetsAt || item.resetsAt * 1000 > Date.now()))
    if (windows.length && windows.every((item) => item!.usedPercent < 100)) return
    if (windows.some((item) => item!.usedPercent >= 100)) return hold
  }
  // Legacy holds have no trustworthy account ownership until a live read confirms exhaustion.
  return hold.engine === engine && hold.accountId === accountId ? hold : undefined
}
