import path from 'node:path'
import { lstat } from 'node:fs/promises'
import { entries } from './files.mjs'

/**
 * A Claude session lives in exactly one project directory of its profile. Finding it lists every project of the
 * profile, and each chat asks again every few seconds, so the answer is trusted for half a minute while the
 * session file is still there; after that the profile is listed again, which also re-checks for ambiguity.
 */
const TTL_MS = 30_000
const MAX_REMEMBERED = 256
const located = new Map()

async function locate(projects, sessionId) {
  const directories = await entries(projects, true)
  if (directories.length > 2000) throw new Error('Demasiados projetos no perfil Claude.')
  const matches = []
  for (const entry of directories) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue
    const base = path.join(projects, entry.name)
    const found = (await entries(base)).some((file) => file.name === `${sessionId}.jsonl` && file.isFile() && !file.isSymbolicLink())
    if (found) matches.push(base)
  }
  if (matches.length > 1) throw new Error('A sessão Claude é ambígua entre projetos.')
  return matches[0]
}

/** The project directory holding the session history, or undefined when the profile has none. */
export async function claudeSessionProject(projects, sessionId, { now = Date.now } = {}) {
  const key = `${projects}\0${sessionId}`
  const known = located.get(key)
  if (known && now() - known.at < TTL_MS) {
    const info = await lstat(path.join(known.base, `${sessionId}.jsonl`)).catch(() => undefined)
    if (info?.isFile()) return known.base
  }
  located.delete(key)
  const base = await locate(projects, sessionId)
  if (!base) return undefined
  if (located.size >= MAX_REMEMBERED) located.clear()
  located.set(key, { base, at: now() })
  return base
}
