import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { createClaudeTranscripts } from './consumption/claude-transcripts.mjs'

const MAX_FILES = 800
const MAX_FILE_BYTES = 64 * 1024 * 1024
const shared = createClaudeTranscripts()

/** Daily token totals from Claude Code transcripts of the last `days` days, each message counted once. */
export async function readClaudeUsage(home, { now = Date.now(), days = 30, transcripts = shared } = {}) {
  const since = now - days * 86_400_000
  const root = path.join(home, 'projects')
  const seen = new Set(), totals = new Map(), used = new Set()
  let truncated = false, last5h = 0
  let projects
  try { projects = await readdir(root) } catch { return { days: [], last5h: 0, scannedFiles: 0, truncated: false } }
  for (const project of projects) {
    let names
    try { names = (await readdir(path.join(root, project))).filter((name) => name.endsWith('.jsonl')) } catch { continue }
    for (const name of names) {
      const file = path.join(root, project, name)
      const info = await stat(file).catch(() => undefined)
      if (!info || info.mtimeMs < since || info.size > MAX_FILE_BYTES) continue
      if (used.size >= MAX_FILES) { truncated = true; continue }
      used.add(file)
      for (const { id, at, day, tokens, cacheRead } of await transcripts.messages(file, info)) {
        if (at < since || (id && seen.has(id))) continue
        if (id) seen.add(id)
        const current = totals.get(day)
        if (current) { current.tokens += tokens; current.cacheRead += cacheRead } else totals.set(day, { tokens, cacheRead })
        if (at >= now - 5 * 3_600_000) last5h += tokens
      }
    }
  }
  transcripts.retain(root + path.sep, used)
  return { days: [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, ...value })), last5h, scannedFiles: used.size, truncated }
}
