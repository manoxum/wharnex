import os from 'node:os'
import path from 'node:path'

export const CLI_ENGINES = Object.freeze(['codex', 'claude'])
const ACCOUNT_ID = /^(?:default|account-[a-f0-9-]{36})$/

/**
 * The only directory a usage read may look at: the account's own CLI home. Named accounts live under
 * ~/.wharnex/<cli>/<account>; the default account is the CLI's own home. Input is validated, never joined raw.
 */
export function cliHome(engine, accountId, { home = os.homedir(), env = process.env } = {}) {
  if (!CLI_ENGINES.includes(engine)) throw new Error('Engine CLI desconhecido.')
  if (!ACCOUNT_ID.test(String(accountId))) throw new Error('Conta CLI inválida.')
  if (accountId !== 'default') return path.join(home, '.wharnex', engine, accountId)
  if (engine === 'codex') return env.CODEX_HOME || path.join(home, '.codex')
  return env.CLAUDE_CONFIG_DIR || path.join(home, '.claude')
}

/** Credentials are only ever stat'ed to learn whether a login exists; their content is never read. */
export const credentialFile = (engine) => engine === 'codex' ? 'auth.json' : '.credentials.json'

export function localDay(timestampMs) {
  const date = new Date(timestampMs)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
