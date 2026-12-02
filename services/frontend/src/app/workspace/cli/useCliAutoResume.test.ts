import { renderHook, act } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { WorkspaceChat } from '../../../lib/chat'
import { useCliAutoResume } from './useCliAutoResume'
afterEach(() => vi.useRealTimers())
it('never resumes a different account using the old account’s exhaustion timer', async () => {
  vi.useFakeTimers()
  const chat = { id: 'a', engine: 'codex', cliAccount: 'new', cliAutoResume: true, cliHold: { kind: 'limit', engine: 'codex', accountId: 'old', since: 1, message: 'exhausted' } } as WorkspaceChat
  const resume = vi.fn().mockResolvedValue(undefined)
  renderHook(() => useCliAutoResume([chat], resume))
  await act(async () => { await vi.advanceTimersByTimeAsync(30 * 60_000) })
  expect(resume).not.toHaveBeenCalled()
})
it('retains automatic resume for the account that actually exhausted its allowance', async () => {
  vi.useFakeTimers()
  const chat = { id: 'a', engine: 'codex', cliAccount: 'old', cliAutoResume: true, cliHold: { kind: 'limit', engine: 'codex', accountId: 'old', since: 1, message: 'exhausted' } } as WorkspaceChat
  const resume = vi.fn().mockResolvedValue(undefined)
  renderHook(() => useCliAutoResume([chat], resume))
  await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
  expect(resume).toHaveBeenCalledWith('a')
})
