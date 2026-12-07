import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '../../lib/transport/http/api'
import type { Session } from '../../types'
import type { WorkspaceChat } from '../../lib/chat/history/workspaceMemory'
import { useWorkspaceAttention } from './useWorkspaceAttention'

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

const session = (id: string, projectPath = '/work/app') => ({ id, project_path: projectPath } as Session)
const chat = (id: string) => ({ id, sessionId: id } as WorkspaceChat)

it('keeps one project polling cadence across active chat and session changes', async () => {
  vi.useFakeTimers()
  const load = vi.spyOn(api, 'workspaceAttention').mockResolvedValue({ records: [] })
  const props = { session: session('a'), chats: [chat('a')], activeChatId: 'a', activeChatOwnsSession: true }
  const view = renderHook(useWorkspaceAttention, { initialProps: props })
  expect(load).toHaveBeenCalledTimes(1)

  const selected = session('b')
  view.rerender({ ...props, session: selected, chats: [chat('a'), chat('b')], activeChatId: 'b' })
  await act(async () => {})
  expect(load).toHaveBeenCalledTimes(1)
  expect(view.result.current.attentionSessions.b).toBe(selected)

  await act(async () => { vi.advanceTimersByTime(15_000) })
  expect(load).toHaveBeenCalledTimes(2)
  view.rerender({ ...props, session: session('c', '/work/other') })
  expect(load).toHaveBeenLastCalledWith('/work/other')
})
