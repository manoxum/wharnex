import { open, readdir } from 'node:fs/promises'
import path from 'node:path'
import { localDay } from './homes.mjs'

const TAIL_BYTES = 256 * 1024
const MAX_FILES = 600

async function readTail(file) {
  const handle = await open(file, 'r')
  try {
    const { size } = await handle.stat()
    const length = Math.min(size, TAIL_BYTES)
    const buffer = Buffer.alloc(length)
    await handle.read(buffer, 0, length, size - length)
    return buffer.toString('utf8')
  } finally { await handle.close() }
}

const limit = (window) => window && Number.isFinite(window.used_percent)
  ? { usedPercent: window.used_percent, windowMinutes: window.window_minutes ?? null, resetsAt: window.resets_at ?? null } : null

/** Newest token_count of a rollout file: cumulative session tokens plus the account's rate-limit snapshot. */
export function lastTokenCount(text) {
  const lines = text.split('\n')
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    if (!lines[index].includes('"token_count"')) continue
    try {
      const entry = JSON.parse(lines[index])
      const info = entry?.payload?.info
      if (entry?.payload?.type !== 'token_count' || !info?.total_token_usage) continue
      return { at: Date.parse(entry.timestamp) || 0, total: Number(info.total_token_usage.total_tokens) || 0, limits: entry.payload.rate_limits, plan: typeof entry.payload.rate_limits?.plan_type === 'string' ? entry.payload.rate_limits.plan_type.slice(0, 24) : undefined }
    } catch { /* a truncated first line of the tail */ }
  }
  return undefined
}

/** Daily token totals and the latest rate limits from Codex session rollouts of the last `days` days. */
export async function readCodexUsage(home, { now = Date.now(), days = 30 } = {}) {
  const totals = new Map()
  let latest, plan, planAt = 0, scanned = 0, truncated = false
  for (let back = 0; back < days; back += 1) {
    const moment = new Date(now - back * 86_400_000)
    const dir = path.join(home, 'sessions', String(moment.getFullYear()), String(moment.getMonth() + 1).padStart(2, '0'), String(moment.getDate()).padStart(2, '0'))
    let names
    try { names = (await readdir(dir)).filter((name) => name.endsWith('.jsonl')) } catch { continue }
    for (const name of names) {
      if (scanned >= MAX_FILES) { truncated = true; break }
      scanned += 1
      const count = lastTokenCount(await readTail(path.join(dir, name)).catch(() => ''))
      if (!count) continue
      const day = localDay(moment.getTime())
      totals.set(day, (totals.get(day) || 0) + count.total)
      if (!latest || count.at > latest.at) latest = count
      if (count.plan && count.at >= planAt) { plan = count.plan; planAt = count.at }
    }
  }
  return {
    days: [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([date, tokens]) => ({ date, tokens })),
    ...(plan ? { plan: { id: plan } } : {}),
    limits: latest?.limits ? { primary: limit(latest.limits.primary), secondary: limit(latest.limits.secondary) } : undefined,
    limitsObservedAt: latest?.limits ? latest.at : undefined,
    scannedFiles: scanned, truncated,
  }
}
