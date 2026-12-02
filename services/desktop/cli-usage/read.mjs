import { stat } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { readClaudePlan } from './claude-plan.mjs'
import { readCodexPlan } from './codex-plan.mjs'
import { readCodexLimits } from './codex-limits.mjs'
import { readClaudeUsage } from './claude-usage.mjs'
import { readCodexUsage } from './codex-usage.mjs'
import { cliHome, credentialFile, localDay } from './homes.mjs'

const sum = (days, from) => days.filter((entry) => entry.date >= from).reduce((total, entry) => total + entry.tokens, 0)

/** Aggregated consumption of one CLI account: numbers only, never message text, paths or credentials. */
export async function readCliUsage({ engine, accountId }, options = {}) {
  const home = cliHome(engine, accountId, options)
  const now = options.now ?? Date.now()
  const loggedIn = await stat(path.join(home, credentialFile(engine))).then((info) => info.isFile(), () => false)
  const usage = engine === 'codex' ? await readCodexUsage(home, { now }) : await readClaudeUsage(home, { now })
  // Claude keeps its account block in ~/.claude.json for the default home and in <home>/.claude.json otherwise.
  const claudeFile = path.join(accountId === 'default' && !(options.env ?? process.env).CLAUDE_CONFIG_DIR ? (options.home ?? os.homedir()) : home, '.claude.json')
  // Codex answers for itself (works before the account has any session); session records are the fallback.
  const livePlan = engine === 'codex' && loggedIn ? await readCodexPlan(home, options.codexPlan) : undefined
  const liveLimits = engine === 'codex' && loggedIn
    ? await readCodexLimits(home, options.codexLimits ?? options.codexPlan) : undefined
  const limits = liveLimits ?? usage.limits
  const plan = engine === 'claude' ? await readClaudePlan(claudeFile) : livePlan ? { id: livePlan } : usage.plan
  const day = (back) => localDay(now - back * 86_400_000)
  return {
    engine, accountId, loggedIn, ...(plan ? { plan } : {}), days: usage.days,
    today: sum(usage.days, day(0)), last7d: sum(usage.days, day(6)), last30d: sum(usage.days, day(29)),
    ...(limits ? { limits } : {}), ...(engine === 'claude' ? { last5h: usage.last5h } : {}),
    scannedFiles: usage.scannedFiles, truncated: usage.truncated,
  }
}
