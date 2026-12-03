import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { api, type CliUsageSnapshot } from '../../../lib/transport/http/api'
import { useSessionUsage } from './useSessionUsage'

vi.mock('../../../lib/transport/http/api', () => ({ api: { cliUsage: vi.fn() } }))
const sample: CliUsageSnapshot = { engine: 'claude', context_tokens: 1000, context_window: 200000, cache_read_tokens: 900, cache_ttl_seconds: 3600, last_activity_at: '2026-12-03T10:00:00Z' }
afterEach(() => { vi.clearAllMocks(); vi.restoreAllMocks() })

it('refreshes passive usage when returning to the window and removes listeners on unmount', async () => {
  const read = vi.mocked(api.cliUsage).mockResolvedValue({ usage: sample })
  const hook = renderHook(() => useSessionUsage('backend', 'claude', 'work', 'native'))
  await waitFor(() => expect(hook.result.current).toEqual(sample))
  const fresh = { ...sample, last_activity_at: '2026-12-03T11:00:00Z' }
  read.mockResolvedValue({ usage: fresh })
  await act(async () => { window.dispatchEvent(new Event('focus')) })
  expect(hook.result.current).toEqual(fresh)
  expect(read).toHaveBeenLastCalledWith('backend', { engine: 'claude', account: 'work', sessionId: 'native' })
  hook.unmount()
  window.dispatchEvent(new Event('focus'))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(read).toHaveBeenCalledTimes(2)
})

it('ignores hidden visibility changes and coalesces simultaneous focus and visibility refreshes', async () => {
  const read = vi.mocked(api.cliUsage).mockResolvedValue({ usage: sample })
  const hook = renderHook(() => useSessionUsage('backend', 'claude', 'work', 'native'))
  await waitFor(() => expect(hook.result.current).toEqual(sample))
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
  expect(read).toHaveBeenCalledTimes(1)
  visibility.mockReturnValue('visible')
  await act(async () => {
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(read).toHaveBeenCalledTimes(2)
})

it('discards an in-flight reply from a previous chat or account', async () => {
  let finish!: (value: { usage: CliUsageSnapshot }) => void
  vi.mocked(api.cliUsage).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    .mockResolvedValue({ usage: { ...sample, engine: 'codex', cache_ttl_seconds: 0 } })
  const hook = renderHook(({ account }) => useSessionUsage('backend', 'codex', account, 'native'), { initialProps: { account: 'old' } })
  hook.rerender({ account: 'new' })
  await waitFor(() => expect(hook.result.current?.engine).toBe('codex'))
  await act(async () => finish({ usage: sample }))
  expect(hook.result.current?.engine).toBe('codex')
})
