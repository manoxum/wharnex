import { readFile, stat } from 'node:fs/promises'

const MAX_BYTES = 8 * 1024 * 1024
const LABELS = { claude_pro: 'pro', claude_max: 'max', claude_team: 'team', claude_enterprise: 'enterprise', claude_free: 'free', claude_ai: 'free' }

/**
 * Plan of a Claude Code account from the `oauthAccount` block of its `.claude.json`. Only the plan fields are
 * picked out; the file also holds account identifiers that are never returned, and tokens live elsewhere.
 */
export async function readClaudePlan(file) {
  try {
    if ((await stat(file)).size > MAX_BYTES) return undefined
    const account = JSON.parse(await readFile(file, 'utf8'))?.oauthAccount
    const type = typeof account?.organizationType === 'string' ? account.organizationType : ''
    if (!type) return undefined
    const tier = /(\d+x)$/.exec(String(account.organizationRateLimitTier || ''))?.[1]
    return { id: LABELS[type] || type.replace(/^claude_/, '').slice(0, 24), ...(tier ? { tier } : {}) }
  } catch { return undefined }
}
