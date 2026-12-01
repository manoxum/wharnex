import { describe, expect, it } from 'vitest'
import { detectUsageLimit, parseResetTime } from './usageLimit'

const now = new Date(2026, 11, 1, 22, 0, 0).getTime()

describe('usage limit detection', () => {
  it('detects Claude Code and reads a same-day or next-day clock time', () => {
    const found = detectUsageLimit('\x1b[31m5-hour limit reached ∙ resets 5pm\x1b[0m\n', now)
    expect(found?.message).toContain('5-hour limit reached')
    expect(new Date(found!.resetAt!).getHours()).toBe(17)
    expect(found!.resetAt!).toBeGreaterThan(now)
  })
  it('reads a dated reset', () => {
    const at = parseResetTime('You\'ve hit your limit · resets Fri, Dec 4 at 5:00 PM', now)!
    const date = new Date(at)
    expect([date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()]).toEqual([11, 4, 17, 0])
  })
  it('detects Codex and reads a relative or clock retry', () => {
    expect(detectUsageLimit("■ You've hit your usage limit. Try again at 10:30 PM.", now)?.resetAt).toBe(new Date(2026, 11, 1, 22, 30).getTime())
    expect(detectUsageLimit("You've hit your usage limit. Please try again in 2h 5m.", now)?.resetAt).toBe(now + 125 * 60_000)
  })
  it('reports the limit without an instant when none is stated, and ignores ordinary output', () => {
    expect(detectUsageLimit('Usage limit reached. Upgrade your plan.', now)).toEqual({ message: 'Usage limit reached. Upgrade your plan.', resetAt: undefined })
    expect(detectUsageLimit('Compiling… done\nAll tests passed', now)).toBeUndefined()
    expect(detectUsageLimit('the rate of change reached its limit', now)).toBeUndefined()
  })
})
