import { expect, it } from 'vitest'
import { cliHoldForAccount, limitContradicted } from './scope'
import type { CliUsage } from '../usage'
const hold = { kind: 'limit' as const, engine: 'codex' as const, accountId: 'old', since: 1, message: 'exhausted' }
it('does not carry an exhausted account hold to a different account or engine', () => {
  expect(cliHoldForAccount(hold, 'codex', 'new')).toBeUndefined()
  expect(cliHoldForAccount(hold, 'claude', 'old')).toBeUndefined()
  expect(cliHoldForAccount(hold, 'codex', 'old')).toBe(hold)
})
it('live available allowance overrides replayed limit messages, while recorded history cannot', () => {
  const usage = { engine: 'codex', accountId: 'old', limitsSource: 'live', limitsObservedAt: Date.now(), limits: { primary: { usedPercent: 35, resetsAt: null }, secondary: null } } as CliUsage
  expect(cliHoldForAccount(hold, 'codex', 'old', usage)).toBeUndefined()
  expect(cliHoldForAccount(hold, 'codex', 'old', { ...usage, limitsSource: 'recorded' })).toBe(hold)
})
it('does not claim a legacy unscoped hold belongs to the selected account without live exhaustion', () => {
  expect(cliHoldForAccount({ kind: 'limit', since: 1, message: 'old replay' }, 'codex', 'new')).toBeUndefined()
  const pause = { kind: 'paused' as const, since: 1 }
  expect(cliHoldForAccount(pause, 'codex', 'new')).toBe(pause)
})
it('accepts Claude allowance evidence for as long as its once-a-minute status line can take to report', () => {
  const claude = { ...hold, engine: 'claude' as const }
  const usage = { engine: 'claude', accountId: 'old', limitsSource: 'live', limitsObservedAt: Date.now() - 70_000, limits: { primary: null, secondary: { usedPercent: 62, resetsAt: null } } } as CliUsage
  expect(cliHoldForAccount(claude, 'claude', 'old', usage)).toBeUndefined()
  // A reading taken before the hold began says nothing about it.
  const fresh = { ...hold, since: Date.now() }
  expect(cliHoldForAccount(fresh, 'codex', 'old', { ...usage, engine: 'codex' })).toBe(fresh)
})

const claude = { ...hold, engine: 'claude' as const, accountId: 'a', since: 1_000 }
const reading = (observedAt: number, used: number, source: 'live' | 'recorded' = 'recorded') => ({ engine: 'claude', accountId: 'a', limitsSource: source, limitsObservedAt: observedAt,
  limits: { primary: { usedPercent: used, windowMinutes: 300, resetsAt: null }, secondary: { usedPercent: 87, windowMinutes: 10080, resetsAt: null } } }) as CliUsage
it('releases a Claude hold once any reading after it shows allowance left, even when that reading is minutes old', () => {
  expect(cliHoldForAccount(claude, 'claude', 'a', reading(5_000, 45))).toBeUndefined()
  expect(cliHoldForAccount(claude, 'claude', 'a', reading(500, 45))).toBe(claude) // older than the hold: says nothing about it
  expect(cliHoldForAccount(claude, 'claude', 'a', reading(5_000, 100))).toBe(claude)
})
it('does not believe a limit notice while the account\'s own numbers say there is allowance', () => {
  const now = 10_000_000
  expect(limitContradicted(reading(now - 60_000, 45), 'claude', 'a', now)).toBe(true)
  expect(limitContradicted(reading(now - 3_600_000, 45), 'claude', 'a', now)).toBe(false)
  expect(limitContradicted(reading(now - 60_000, 100), 'claude', 'a', now)).toBe(false)
  expect(limitContradicted(undefined, 'claude', 'a', now)).toBe(false)
})
