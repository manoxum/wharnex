import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useNativeSessionMetadata } from './useNativeSessionMetadata'
const ID = '123e4567-e89b-12d3-a456-426614174000'
afterEach(() => { delete window.wharnessDesktop })

it('pins Codex only after the CLI reports its identity and forwards its native title', async () => {
  const sessionMetadata = vi.fn().mockResolvedValue({ session_id: ID, title: 'Native title' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata } } })
  const onMetadata = vi.fn()
  const { result } = renderHook(() => useNativeSessionMetadata({ chatId: 'a', engine: 'codex', accountId: 'default', projectPath: '/p', pinned: false, onMetadata }))
  expect(sessionMetadata).not.toHaveBeenCalled()
  act(() => { result.current(ID.slice(0, 29)) })
  await waitFor(() => expect(onMetadata).toHaveBeenCalledWith({ session_id: ID, title: 'Native title' }))
  expect(sessionMetadata).toHaveBeenCalledWith({ engine: 'codex', accountId: 'default', projectPath: '/p', sessionHint: ID.slice(0, 29) })
})

it('discards a delayed title after switching accounts', async () => {
  let finish!: (value: { session_id: string; title: string }) => void
  const sessionMetadata = vi.fn().mockImplementation(() => new Promise((resolve) => { finish = resolve }))
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata } } })
  const onMetadata = vi.fn()
  const { rerender } = renderHook(({ accountId }) => useNativeSessionMetadata({ chatId: 'a', engine: 'claude', accountId, projectPath: '/p', sessionId: ID, pinned: true, onMetadata }), { initialProps: { accountId: 'old' } })
  const old = finish
  rerender({ accountId: 'new' })
  await act(async () => { old({ session_id: ID, title: 'Old account title' }) })
  expect(onMetadata).not.toHaveBeenCalled()
})
