import { activeNativeSessionIds } from '../session-transfer/index.mjs'

/**
 * A working chat asks every few seconds whether its CLI process is still alive, and each answer walks the whole
 * process table. Chats of the same engine, profile and project share one walk for a few seconds: liveness is only
 * a hint beside the structured native state, never the proof of ownership recovery and discovery sweep for.
 */
const TTL_MS = 3000
const MAX_REMEMBERED = 64
const walks = new Map()

export function liveSessionIds(engine, profile, project, { now = Date.now, sweep = activeNativeSessionIds } = {}) {
  const key = `${engine}\0${profile}\0${project || ''}`
  const known = walks.get(key)
  if (known && now() - known.at < TTL_MS) return known.ids
  if (walks.size >= MAX_REMEMBERED && !known) walks.clear()
  const entry = { at: now(), ids: Promise.resolve().then(() => sweep(engine, profile, project)) }
  entry.ids.catch(() => { if (walks.get(key) === entry) walks.delete(key) })
  walks.set(key, entry)
  return entry.ids
}
