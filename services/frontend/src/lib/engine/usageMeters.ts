import type { CliUsageSnapshot } from '../transport/http/api'

export type CacheState = { kind: 'none' } | { kind: 'warm'; remainingMs: number; ttlMs: number } | { kind: 'cold' }

/** The prompt cache is warm until its lifetime, counted from the last write or read, runs out. Engines without an explicit lifetime have none to show. */
export function cacheState(usage: CliUsageSnapshot | null | undefined, now: number): CacheState {
  if (!usage || !usage.cache_ttl_seconds || !usage.last_activity_at) return { kind: 'none' }
  const at = Date.parse(usage.last_activity_at)
  if (Number.isNaN(at)) return { kind: 'none' }
  const ttlMs = usage.cache_ttl_seconds * 1000
  const remainingMs = at + ttlMs - now
  return remainingMs > 0 ? { kind: 'warm', remainingMs, ttlMs } : { kind: 'cold' }
}

/** mm:ss under ten minutes, whole minutes above (a countdown that moves every second only matters near the end). */
export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  if (seconds >= 600) return `${Math.ceil(seconds / 60)}m`
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export type ContextState = { percent: number; tone: 'ok' | 'warn' | 'high'; used: number; window: number }

export function contextState(usage: CliUsageSnapshot | null | undefined): ContextState | undefined {
  if (!usage || !usage.context_window || usage.context_tokens <= 0) return undefined
  const percent = Math.min(100, Math.round((usage.context_tokens / usage.context_window) * 100))
  return { percent, tone: percent >= 90 ? 'high' : percent >= 70 ? 'warn' : 'ok', used: usage.context_tokens, window: usage.context_window }
}

export const formatTokens = (tokens: number) => tokens >= 1_000_000 ? `${(tokens / 1_000_000).toFixed(tokens % 1_000_000 ? 1 : 0)}M` : tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens)
