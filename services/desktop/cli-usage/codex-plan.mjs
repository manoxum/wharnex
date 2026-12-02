import { requestCodexAppServer } from './codex-app-server.mjs'

const PLAN_TTL_MS = 10 * 60_000
const MISS_TTL_MS = 60_000
const cache = new Map()

/**
 * Asks the Codex CLI itself (`account/read` over its local app-server) for the account's plan. The CLI reads its own
 * credentials; only the plan name is kept here — the e-mail and workspace it also answers with are dropped.
 */
async function ask(home, options = {}) {
  const account = await requestCodexAppServer(home, 'account/read', { refreshToken: false }, options)
  const plan = account?.account?.planType
  return typeof plan === 'string' && /^[a-z_]{1,24}$/.test(plan) ? plan : undefined
}

export async function readCodexPlan(home, options = {}) {
  const now = options.now ?? Date.now()
  const hit = cache.get(home)
  if (hit && now - hit.at < (hit.plan ? PLAN_TTL_MS : MISS_TTL_MS)) return hit.plan
  const plan = await ask(home, options)
  cache.set(home, { at: now, plan })
  return plan
}

export const forgetCodexPlans = () => cache.clear()
export const forgetCodexPlan = (home) => { cache.delete(home) }
