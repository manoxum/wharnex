import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import { newWorkspaceChat, type WorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import { loadLastEngine, saveLastEngine } from '../../../lib/engine'
import { loadComposerPanels, saveComposerPanels } from '../../../components/agent/workspace/cli/layout'
import { prepareNewChat, useRememberedChatEngine } from './defaults'

const session = { id: 'new-session', project_path: '/project', chat_transport_mode: 'scraper' } as Session
const chat = (engine: WorkspaceChat['engine'], sessionId = session.id) => ({ ...newWorkspaceChat(sessionId, 'Chat', 'chat'), engine })
afterEach(() => localStorage.clear())

it('remembers the engine of a restored or newly selected chat, including manual transport', () => {
  saveLastEngine('whx')
  const hook = renderHook(({ active, current }) => useRememberedChatEngine(active, current), {
    initialProps: { active: chat('codex'), current: session },
  })
  expect(hook.result.current).toBe('codex')
  expect(loadLastEngine()).toBe('codex')
  hook.rerender({ active: chat('claude'), current: session })
  expect(loadLastEngine()).toBe('claude')
  hook.rerender({ active: chat('whx'), current: { ...session, chat_transport_mode: 'manual' } })
  expect(loadLastEngine()).toBe('manual')
})

it('does not remember an outgoing chat with another chat session during restoration', () => {
  saveLastEngine('claude')
  const { result } = renderHook(() => useRememberedChatEngine(chat('whx', 'outgoing'), session))
  expect(result.current).toBe('claude')
  expect(loadLastEngine()).toBe('claude')
})

it.each(['codex', 'claude'] as const)('new %s chats open both panes despite older folded preferences', async (engine) => {
  saveComposerPanels({ ...loadComposerPanels('/project'), chatOpen: false, terminalOpen: false })
  saveComposerPanels({ ...loadComposerPanels('/project', 'old-session'), chatOpen: false, terminalOpen: false })
  const result = await prepareNewChat(session, engine, 'new-chat')
  expect(result.chat.engine).toBe(engine)
  if (engine === 'claude') expect(result.chat.cliSessionId).toMatch(/^[a-f0-9-]{36}$/)
  else expect(result.chat.cliSessionId).toBeUndefined()
  expect(loadComposerPanels('/project', session.id)).toMatchObject({ chatOpen: true, terminalOpen: true, opened: true })
  expect(loadComposerPanels('/project', 'old-session')).toMatchObject({ chatOpen: false, terminalOpen: false })
})

it('keeps manual as the new chat transport and does not silently change engines on failure', async () => {
  const transport = { setChatTransportMode: vi.fn().mockResolvedValue({ ...session, chat_transport_mode: 'manual' }) }
  const result = await prepareNewChat(session, 'manual', 'manual-chat', transport)
  expect(transport.setChatTransportMode).toHaveBeenCalledWith(session.id, 'manual')
  expect(result.session.chat_transport_mode).toBe('manual')
  transport.setChatTransportMode.mockRejectedValue(new Error('transport unavailable'))
  await expect(prepareNewChat(session, 'manual', 'failed-chat', transport)).rejects.toThrow('transport unavailable')
})

it('restores a remembered engine when there is no active chat yet', () => {
  act(() => saveLastEngine('codex'))
  const { result } = renderHook(() => useRememberedChatEngine(undefined, undefined))
  expect(result.current).toBe('codex')
})
