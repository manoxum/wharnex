import type { UsageLimit } from '../usageLimit'
import type { CliHold, CliLimitNotice } from './contracts'

// The same wording can only be a genuinely new stop once a later window ends at that clock time again.
const REPLAY_MS = 20 * 3_600_000

/**
 * Decides whether a limit notice read from the terminal is a stop to raise. CLIs redraw their transcript, so a notice
 * reappears long after it was printed: the first reading of its reset instant stands, and once that instant has passed
 * the same line is history, not a new limit.
 */
export function limitHoldFromNotice(limit: UsageLimit, chat: { cliHold?: CliHold; cliLimitNotice?: CliLimitNotice }, now = Date.now()): CliLimitNotice | undefined {
  if (chat.cliHold?.kind === 'limit' && chat.cliHold.message === limit.message) return
  const known = chat.cliLimitNotice
  const replay = known?.message === limit.message && known.resetAt !== undefined && now - known.resetAt < REPLAY_MS
  const resetAt = replay ? known.resetAt : limit.resetAt
  if (resetAt !== undefined && resetAt <= now) return
  return { message: limit.message, resetAt }
}
