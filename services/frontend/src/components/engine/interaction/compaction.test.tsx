import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ownCliActivity } from '../../../lib/engine/activity'
import { requestCliCompaction } from './requests'
import { useQuestionInteraction } from './useQuestionInteraction'

it.each(['codex', 'claude'] as const)('sends /compact to the owned idle %s terminal without using planner submission', async (engine) => {
  const id = `compact-${engine}`
  const activity = ownCliActivity(id)
  const { result, unmount } = renderHook(() => useQuestionInteraction(id, engine, true, true))
  const terminal = { focus: vi.fn(), key: vi.fn(), reply: vi.fn().mockResolvedValue(true) }
  result.current.terminal.current = terminal
  act(() => { activity.report('working'); requestCliCompaction(id) })
  expect(terminal.reply).not.toHaveBeenCalled()
  act(() => { activity.report('idle') })
  act(() => { requestCliCompaction('another-chat'); requestCliCompaction(id) })
  await waitFor(() => expect(terminal.reply).toHaveBeenCalledExactlyOnceWith('/compact'))
  expect(terminal.key).not.toHaveBeenCalled()
  unmount(); activity.dispose()
})

it('refuses compaction while the explicit question controls are open', () => {
  const activity = ownCliActivity('compact-question')
  activity.report('idle')
  const { result, unmount } = renderHook(() => useQuestionInteraction('compact-question', 'claude', true, true))
  const reply = vi.fn()
  result.current.terminal.current = { focus: vi.fn(), key: vi.fn(), reply }
  act(() => { result.current.onOpen() })
  act(() => { requestCliCompaction('compact-question') })
  expect(reply).not.toHaveBeenCalled()
  expect(result.current.commandError).toContain('Feche os controlos')
  unmount(); activity.dispose()
})
