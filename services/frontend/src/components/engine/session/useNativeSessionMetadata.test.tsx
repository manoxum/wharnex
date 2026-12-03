import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useNativeSessionMetadata } from './useNativeSessionMetadata'
const ID = '123e4567-e89b-12d3-a456-426614174000'
afterEach(() => { delete window.wharnessDesktop; vi.useRealTimers() })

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

it('allows exact active-process discovery for existing CLI processes without a title hint', async () => {
  const sessionMetadata = vi.fn().mockResolvedValue({ session_id: ID, title: 'Existing native thread' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata } } })
  const onMetadata = vi.fn()
  renderHook(() => useNativeSessionMetadata({ chatId: 'legacy', engine: 'codex', accountId: 'default', projectPath: '/p', pinned: false, discoverActive: true, onMetadata }))
  await waitFor(() => expect(onMetadata).toHaveBeenCalledWith({ session_id: ID, title: 'Existing native thread' }))
  expect(sessionMetadata).toHaveBeenCalledWith({ engine: 'codex', accountId: 'default', projectPath: '/p', discoverActive: true })
})

it.each(['codex', 'claude'] as const)('keeps polling the exact %s session until its generated title becomes available', async (engine) => {
  vi.useFakeTimers()
  const sessionMetadata = vi.fn().mockResolvedValueOnce({ session_id: ID, title: '' }).mockResolvedValue({ session_id: ID, title: 'Generated later' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata } } })
  const onMetadata = vi.fn()
  renderHook(() => useNativeSessionMetadata({ chatId: 'delayed-title', engine, accountId: 'default', projectPath: '/p', sessionId: ID, pinned: true, onMetadata }))
  await act(async () => { await Promise.resolve() })
  expect(onMetadata).toHaveBeenLastCalledWith({ session_id: ID, title: '' })
  await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
  expect(onMetadata).toHaveBeenLastCalledWith({ session_id: ID, title: 'Generated later' })
  expect(sessionMetadata).toHaveBeenLastCalledWith({ engine, accountId: 'default', projectPath: '/p', sessionId: ID })
})

it('does not pin a different conversation when a saved chat is missing its exact ID', () => {
  const sessionMetadata = vi.fn().mockResolvedValue({ session_id: ID, title: 'Another chat' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata } } })
  const onMetadata = vi.fn()
  renderHook(() => useNativeSessionMetadata({ chatId: 'legacy', engine: 'codex', accountId: 'default', projectPath: '/p', pinned: true, onMetadata }))
  expect(sessionMetadata).not.toHaveBeenCalled()
  expect(onMetadata).not.toHaveBeenCalled()
})
