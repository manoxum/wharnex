import { spawn } from 'node:child_process'
import os from 'node:os'
import { resolveCliBinary } from './binaries.mjs'
import { forgetCodexPlan } from './codex-plan.mjs'
import { cliHome } from './homes.mjs'

const ARGS = { codex: ['logout'], claude: ['auth', 'logout'] }
const HOME_VARIABLE = { codex: 'CODEX_HOME', claude: 'CLAUDE_CONFIG_DIR' }

/**
 * Signs one account out through the CLI's own logout command, which removes the credentials it stored. Wharnex only
 * names the engine and the account; it never touches the credential files itself.
 */
export async function logoutCli({ engine, accountId }, { spawnProcess = spawn, binary, timeoutMs = 15_000, env = process.env, home = os.homedir() } = {}) {
  const directory = cliHome(engine, accountId, { home, env })
  const file = binary ?? await resolveCliBinary(engine, { env, home })
  if (!file) return { ok: false, reason: 'cli-missing' }
  const childEnv = accountId === 'default' && engine === 'claude' ? { ...env } : { ...env, [HOME_VARIABLE[engine]]: directory }
  const result = await new Promise((resolve) => {
    let finished = false
    const finish = (value) => { if (finished) return; finished = true; clearTimeout(timer); resolve(value) }
    const child = spawnProcess(file, ARGS[engine], { env: childEnv, stdio: 'ignore' })
    const timer = setTimeout(() => { try { child.kill() } catch { /* already gone */ } finish({ ok: false, reason: 'timeout' }) }, timeoutMs)
    child.on('error', () => finish({ ok: false, reason: 'cli-missing' }))
    child.on('exit', (code) => finish(code === 0 ? { ok: true } : { ok: false, reason: 'failed' }))
  })
  forgetCodexPlan(directory)
  return result
}
