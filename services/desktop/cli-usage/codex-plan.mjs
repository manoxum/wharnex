import { spawn } from 'node:child_process'
import readline from 'node:readline'
import { resolveCliBinary } from './binaries.mjs'

const PLAN_TTL_MS = 10 * 60_000
const MISS_TTL_MS = 60_000
const cache = new Map()

/**
 * Asks the Codex CLI itself (`account/read` over its local app-server) for the account's plan. The CLI reads its own
 * credentials; only the plan name is kept here — the e-mail and workspace it also answers with are dropped.
 */
function ask(home, { spawnProcess = spawn, binary, timeoutMs = 6000, env = process.env } = {}) {
  return new Promise((resolve) => {
    let child, done = false
    const finish = (plan) => { if (done) return; done = true; clearTimeout(timer); try { child?.kill() } catch { /* already gone */ } resolve(plan) }
    const timer = setTimeout(() => finish(undefined), timeoutMs)
    Promise.resolve(binary ?? resolveCliBinary('codex', { env })).then((file) => {
      if (!file) return finish(undefined)
      child = spawnProcess(file, ['app-server'], { env: { ...env, CODEX_HOME: home }, stdio: ['pipe', 'pipe', 'ignore'] })
      child.on('error', () => finish(undefined)); child.on('exit', () => finish(undefined))
      readline.createInterface({ input: child.stdout }).on('line', (line) => {
        let message
        try { message = JSON.parse(line) } catch { return }
        if (message?.id !== 2) return
        const plan = message.result?.account?.planType
        finish(typeof plan === 'string' && /^[a-z_]{1,24}$/.test(plan) ? plan : undefined)
      })
      const send = (payload) => child.stdin.write(`${JSON.stringify(payload)}\n`)
      send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'wharnex', title: 'Wharnex', version: '1' } } })
      send({ method: 'initialized' })
      send({ id: 2, method: 'account/read', params: { refreshToken: false } })
    }, () => finish(undefined))
  })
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
