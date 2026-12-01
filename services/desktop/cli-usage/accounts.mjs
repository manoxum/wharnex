import { readdir } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { CLI_ENGINES } from './homes.mjs'

/** Named account profiles that already exist under ~/.wharnex/<cli>/. Names only, no content. */
export async function listCliAccounts(engine, { home = os.homedir() } = {}) {
  if (!CLI_ENGINES.includes(engine)) throw new Error('Engine CLI desconhecido.')
  try {
    const entries = await readdir(path.join(home, '.wharnex', engine), { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory() && /^account-[a-f0-9-]{36}$/.test(entry.name)).map((entry) => entry.name).slice(0, 8)
  } catch { return [] }
}
