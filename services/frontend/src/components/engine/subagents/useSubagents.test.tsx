import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useSubagents } from './useSubagents'
const read = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/engine/subagents', () => ({ readNativeSubagents: read, subagentMonitorAvailable: () => true }))
const SESSION = '123e4567-e89b-12d3-a456-426614174000'
const empty = { agents: [], observedAt: 1, truncated: false }
afterEach(() => { vi.clearAllMocks(); vi.restoreAllMocks() })
it('discards delayed results from the outgoing account and never overlaps polls', async () => {
  let finish!: (value: typeof empty) => void
  read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve })).mockResolvedValue(empty)
  const { result, rerender, unmount } = renderHook(({ accountId }) => useSubagents({ engine: 'codex', accountId, sessionId: SESSION, expanded: false }), { initialProps: { accountId: 'old' } })
  act(() => { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('focus')) })
  expect(read).toHaveBeenCalledTimes(1)
  rerender({ accountId: 'new' })
  expect(read).toHaveBeenCalledTimes(1)
  await act(async () => finish({ ...empty, observedAt: 999 }))
  expect(result.current.data).toBeUndefined()
  act(() => window.dispatchEvent(new Event('focus')))
  await waitFor(() => expect(result.current.data?.observedAt).toBe(1))
  unmount()
})
it('pauses while the document is hidden and refreshes when it becomes visible', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  read.mockResolvedValue(empty)
  const { result, unmount } = renderHook(() => useSubagents({ engine: 'claude', accountId: 'default', sessionId: SESSION, expanded: true }))
  expect(read).not.toHaveBeenCalled()
  visibility.mockReturnValue('visible')
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(result.current.data).toEqual(empty))
  unmount()
})
