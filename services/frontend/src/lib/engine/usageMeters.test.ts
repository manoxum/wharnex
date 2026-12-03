import { describe, expect, it } from 'vitest'
import { cacheState, contextState, formatCountdown, formatTokens } from './usageMeters'
import type { CliUsageSnapshot } from '../transport/http/api'

const usage = (extra: Partial<CliUsageSnapshot> = {}): CliUsageSnapshot => ({ engine: 'claude', context_tokens: 100_000, context_window: 200_000, cache_read_tokens: 90_000, cache_ttl_seconds: 3600, last_activity_at: '2026-12-01T10:00:00.000Z', ...extra })
const at = (iso: string) => Date.parse(iso)

describe('usage meters', () => {
  it('counts the prompt cache down from its last activity and turns cold at zero', () => {
    expect(cacheState(usage(), at('2026-12-01T10:20:00.000Z'))).toEqual({ kind: 'warm', remainingMs: 40 * 60_000, ttlMs: 3_600_000 })
    expect(cacheState(usage(), at('2026-12-01T11:00:00.000Z'))).toEqual({ kind: 'cold' })
  })
  it('shows no cache countdown for an engine without an explicit lifetime or without activity', () => {
    expect(cacheState(usage({ cache_ttl_seconds: 0 }), 0)).toEqual({ kind: 'none' })
    expect(cacheState(null, 0)).toEqual({ kind: 'none' })
    expect(cacheState(usage({ last_activity_at: undefined }), 0)).toEqual({ kind: 'none' })
  })
  it('formats the countdown by magnitude', () => {
    expect(formatCountdown(42 * 60_000)).toBe('42m')
    expect(formatCountdown(4 * 60_000 + 5_000)).toBe('4:05')
    expect(formatCountdown(-5)).toBe('0:00')
  })
  it('rejects invalid TTLs and timestamps instead of displaying a false expiry', () => {
    for (const cache_ttl_seconds of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(cacheState(usage({ cache_ttl_seconds }), 0)).toEqual({ kind: 'none' })
    }
    expect(cacheState(usage({ last_activity_at: 'invalid' }), 0)).toEqual({ kind: 'none' })
  })
  it('reports context usage with a tone that rises near the limit', () => {
    expect(contextState(usage())).toEqual({ percent: 50, tone: 'ok', used: 100_000, window: 200_000 })
    expect(contextState(usage({ context_tokens: 150_000 }))?.tone).toBe('warn')
    expect(contextState(usage({ context_tokens: 190_000 }))?.tone).toBe('high')
    expect(contextState(usage({ context_tokens: 0 }))).toBeUndefined()
    expect(contextState(usage({ context_tokens: 999_999, context_window: 1000 }))?.percent).toBe(100)
  })
  it('abbreviates token counts', () => {
    expect([formatTokens(950), formatTokens(25_948), formatTokens(1_000_000), formatTokens(475_000)]).toEqual(['950', '26k', '1M', '475k'])
  })
})
