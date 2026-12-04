import { expect, it } from 'vitest'
import { eligibleAccount } from './priorities'
import type { CliUsage } from '../consumption/usage'

it('reserves accounts below five percent weekly for manual selection', () => {
  const now = Date.now()
  const usage = { loggedIn: true, limitsObservedAt: now, limits: {
    primary: { usedPercent: 10, windowMinutes: 300, resetsAt: now / 1000 + 1000 },
    secondary: { usedPercent: 95, windowMinutes: 10080, resetsAt: now / 1000 + 1000 },
  } } as CliUsage
  expect(eligibleAccount(usage, now)).toBe(true)
  usage.limits!.secondary!.usedPercent = 95.1
  expect(eligibleAccount(usage, now)).toBe(false)
  usage.limits!.secondary!.usedPercent = 20
  usage.limits!.primary!.usedPercent = 100
  expect(eligibleAccount(usage, now)).toBe(false)
  expect(eligibleAccount({ ...usage, limitsObservedAt: now - 300001 }, now)).toBe(false)
})

it('tries priorities in order and skips exhausted, unknown and nearly depleted accounts', async () => {
  const { selectPriorityAccount, saveAccountPriorities } = await import('./priorities')
  const { addCliAccount } = await import('./registry')
  const now = Date.now()
  localStorage.clear()
  const profiles = addCliAccount('codex', 'Second')
  const second = profiles[1].id
  saveAccountPriorities('codex', ['default', second])
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: {} } })
  try {
    const read = async (_engine: unknown, id: string) => ({
      loggedIn: true, limitsObservedAt: now,
      limits: { secondary: { usedPercent: id === 'default' ? 96 : 20, windowMinutes: 10080, resetsAt: now / 1000 + 1000 } },
    } as CliUsage)
    expect(await selectPriorityAccount('codex', undefined, read)).toBe(second)
    expect(await selectPriorityAccount('codex', second, read)).toBeUndefined()
  } finally {
    delete window.wharnessDesktop
    localStorage.clear()
  }
})

it('accepts dated readings only when a larger maximum age is given', () => {
  const now = Date.now()
  const usage = { loggedIn: true, limitsObservedAt: now - 3_600_000, limits: {
    secondary: { usedPercent: 20, windowMinutes: 10080, resetsAt: now / 1000 + 1000 },
  } } as CliUsage
  expect(eligibleAccount(usage, now)).toBe(false)
  expect(eligibleAccount(usage, now, Number.POSITIVE_INFINITY)).toBe(true)
})

it('does not block a new chat on a dated exhausted reading (plan upgrade)', async () => {
  const { selectNewChatAccount } = await import('./priorities')
  const now = Date.now()
  localStorage.clear()
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: {} } })
  try {
    const mk = (age: number, used: number) => async () => ({ loggedIn: true, limitsObservedAt: now - age, limits: {
      secondary: { usedPercent: used, windowMinutes: 10080, resetsAt: now / 1000 + 1000 } } } as CliUsage)
    expect(await selectNewChatAccount('claude', mk(3_600_000, 100))).toBe('default')
    expect(await selectNewChatAccount('claude', mk(1000, 100))).toBeUndefined()
  } finally { delete window.wharnessDesktop; localStorage.clear() }
})
