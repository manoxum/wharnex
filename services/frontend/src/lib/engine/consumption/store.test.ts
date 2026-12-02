import { afterEach, expect, it, vi } from 'vitest'
import { cliAccountUsageSnapshot, refreshCliAccountUsage, subscribeCliAccountUsage } from './store'
import { readCliUsage, type CliUsage } from '../usage'
vi.mock('../usage', () => ({ cliUsageAvailable: () => true, readCliUsage: vi.fn() }))
const cleanups: Array<() => void> = []
afterEach(() => { cleanups.splice(0).forEach((cleanup) => cleanup()); vi.useRealTimers(); vi.clearAllMocks() })
const sample = (accountId = 'default', percent = 10): CliUsage => ({ accountId, engine: 'codex', loggedIn: true, days: [], today: 0, last7d: 0, last30d: 0, scannedFiles: 0, truncated: false,
  limits: { primary: { usedPercent: percent, resetsAt: null, windowMinutes: 300 }, secondary: null } })

it('shares one in-flight read between the drawer and composer without overlapping polls', async () => {
  vi.useFakeTimers()
  let finish!: (usage: CliUsage) => void
  vi.mocked(readCliUsage).mockImplementation(() => new Promise((resolve) => { finish = resolve }))
  const first = vi.fn(), second = vi.fn()
  cleanups.push(subscribeCliAccountUsage('codex', 'shared', 5000, first))
  cleanups.push(subscribeCliAccountUsage('codex', 'shared', 20000, second))
  expect(readCliUsage).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(30000)
  expect(readCliUsage).toHaveBeenCalledTimes(1)
  finish(sample('shared'))
  await vi.advanceTimersByTimeAsync(0)
  expect(first).toHaveBeenCalledOnce(); expect(second).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(5000)
  expect(readCliUsage).toHaveBeenCalledTimes(2)
})

it('publishes current provider windows to all consumers and keeps account keys isolated', async () => {
  vi.mocked(readCliUsage).mockImplementation(async (_engine, account) => sample(account, account === 'a' ? 18 : 50))
  cleanups.push(subscribeCliAccountUsage('codex', 'a', 5000, vi.fn()))
  cleanups.push(subscribeCliAccountUsage('codex', 'b', 20000, vi.fn()))
  await Promise.all([refreshCliAccountUsage('codex', 'a'), refreshCliAccountUsage('codex', 'b')])
  expect(cliAccountUsageSnapshot('codex', 'a').usage?.limits?.primary?.usedPercent).toBe(18)
  expect(cliAccountUsageSnapshot('codex', 'b').usage?.limits?.primary?.usedPercent).toBe(50)
  vi.mocked(readCliUsage).mockResolvedValue(sample('a', 0))
  await refreshCliAccountUsage('codex', 'a')
  expect(cliAccountUsageSnapshot('codex', 'a').usage?.limits?.primary?.usedPercent).toBe(0)
  expect(cliAccountUsageSnapshot('codex', 'b').usage?.limits?.primary?.usedPercent).toBe(50)
})

it('a failed refresh preserves the last valid value with an explicit error', async () => {
  vi.mocked(readCliUsage).mockResolvedValue(sample('error'))
  cleanups.push(subscribeCliAccountUsage('codex', 'error', 5000, vi.fn()))
  await refreshCliAccountUsage('codex', 'error')
  vi.mocked(readCliUsage).mockRejectedValue(new Error('offline'))
  await expect(refreshCliAccountUsage('codex', 'error')).rejects.toThrow('offline')
  expect(cliAccountUsageSnapshot('codex', 'error')).toMatchObject({ error: 'offline', usage: { accountId: 'error' } })
})

it('stops background polling when its final visible consumer is gone', async () => {
  vi.useFakeTimers()
  vi.mocked(readCliUsage).mockResolvedValue(sample('closed'))
  const stop = subscribeCliAccountUsage('codex', 'closed', 5000, vi.fn())
  await vi.advanceTimersByTimeAsync(0)
  stop()
  await vi.advanceTimersByTimeAsync(60000)
  expect(readCliUsage).toHaveBeenCalledTimes(1)
})
