import { createReadStream } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import readline from 'node:readline'
import { localDay } from './homes.mjs'

const MAX_FILES = 800
const MAX_FILE_BYTES = 64 * 1024 * 1024

/** Tokens spent by one assistant message; cache reads are reported apart because they are cheap. */
export function messageTokens(usage) {
  const number = (value) => Number.isFinite(value) ? value : 0
  return { tokens: number(usage?.input_tokens) + number(usage?.output_tokens) + number(usage?.cache_creation_input_tokens), cacheRead: number(usage?.cache_read_input_tokens) }
}

/** Daily token totals from Claude Code transcripts of the last `days` days, each message counted once. */
export async function readClaudeUsage(home, { now = Date.now(), days = 30 } = {}) {
  const since = now - days * 86_400_000
  const seen = new Set(), totals = new Map()
  let scanned = 0, truncated = false, last5h = 0
  let projects
  try { projects = await readdir(path.join(home, 'projects')) } catch { return { days: [], last5h: 0, scannedFiles: 0, truncated: false } }
  for (const project of projects) {
    let names
    try { names = (await readdir(path.join(home, 'projects', project))).filter((name) => name.endsWith('.jsonl')) } catch { continue }
    for (const name of names) {
      const file = path.join(home, 'projects', project, name)
      const info = await stat(file).catch(() => undefined)
      if (!info || info.mtimeMs < since || info.size > MAX_FILE_BYTES) continue
      if (scanned >= MAX_FILES) { truncated = true; continue }
      scanned += 1
      const lines = readline.createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity })
      for await (const line of lines) {
        if (!line.includes('"usage"')) continue
        let entry
        try { entry = JSON.parse(line) } catch { continue }
        const at = Date.parse(entry?.timestamp)
        const usage = entry?.message?.usage
        const id = entry?.message?.id
        if (!usage || !Number.isFinite(at) || at < since || (id && seen.has(id))) continue
        if (id) seen.add(id)
        const spent = messageTokens(usage)
        const day = localDay(at)
        const current = totals.get(day) || { tokens: 0, cacheRead: 0 }
        totals.set(day, { tokens: current.tokens + spent.tokens, cacheRead: current.cacheRead + spent.cacheRead })
        if (at >= now - 5 * 3_600_000) last5h += spent.tokens
      }
    }
  }
  return { days: [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, ...value })), last5h, scannedFiles: scanned, truncated }
}
