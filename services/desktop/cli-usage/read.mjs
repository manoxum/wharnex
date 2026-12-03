import { readClaudeLimits } from './claude-limits.mjs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { readClaudePlan } from './claude-plan.mjs'
import { readCodexPlan } from './codex-plan.mjs'
import { readCodexLimits } from './codex-limits.mjs'
import { readClaudeUsage } from './claude-usage.mjs'
import { readCodexUsage } from './consumption/codex.mjs'
import { cliHome, credentialFile, localDay } from './homes.mjs'

const sum = (days, from) => days.filter((entry) => entry.date >= from).reduce((total, entry) => total + entry.tokens, 0)

/** Aggregated consumption of one CLI account: numbers only, never message text, paths or credentials. */
export async function readCliUsage({ engine, accountId }, options = {}) {
  const home = cliHome(engine, accountId, options)
  const now = options.now ?? Date.now()
  const loggedIn = await stat(path.join(home, credentialFile(engine))).then((info) => info.isFile(), () => false)
  const claudeFile = path.join(accountId === 'default' && !(options.env ?? process.env).CLAUDE_CONFIG_DIR ? (options.home ?? os.homedir()) : home, '.claude.json')
  const [usage, livePlan, liveLimits] = await Promise.all([
    engine === 'codex' ? readCodexUsage(home, { now }) : readClaudeUsage(home, { now }),
    engine === 'codex' && loggedIn ? readCodexPlan(home, options.codexPlan) : undefined,
    engine === 'codex' && loggedIn ? readCodexLimits(home, options.codexLimits ?? options.codexPlan) : engine === 'claude' && loggedIn ? readClaudeLimits(home, now) : undefined,
  ])
  const claudeObservedAt = engine === 'claude' ? liveLimits?.observedAt : undefined
  const currentLimits = engine === 'claude' && liveLimits ? { primary: liveLimits.primary, secondary: liveLimits.secondary } : liveLimits
  const limits = currentLimits ?? usage.limits
  const freshLimits = currentLimits && (!claudeObservedAt || now - claudeObservedAt <= 300000)
  const plan = engine === 'claude' ? await readClaudePlan(claudeFile) : livePlan ? { id: livePlan } : usage.plan
  const day = (back) => localDay(now - back * 86_400_000)
  return {
    engine, accountId, loggedIn, ...(plan ? { plan } : {}), days: usage.days,
    today: sum(usage.days, day(0)), last7d: sum(usage.days, day(6)), last30d: sum(usage.days, day(29)),
    observedAt: now,
    ...(limits ? { limits, limitsSource: freshLimits ? 'live' : 'recorded', limitsObservedAt: claudeObservedAt ?? (liveLimits ? now : usage.limitsObservedAt) } : {}), ...(engine === 'claude' ? { last5h: usage.last5h } : {}),
    scannedFiles: usage.scannedFiles, truncated: usage.truncated,
  }
}
