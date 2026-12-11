import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import { newWorkspaceChat, type WorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import { loadLastEngine, saveLastEngine } from '../../../lib/engine'
import { loadComposerPanels, saveComposerPanels } from '../../../components/agent/workspace/cli/layout'
import { newPendingWorkspaceChat, prepareNewChat, useRememberedChatEngine } from './defaults'

const session = { id: 'new-session', project_path: '/project', chat_transport_mode: 'scraper' } as Session
const chat = (engine: WorkspaceChat['engine'], sessionId = session.id) => ({ ...newWorkspaceChat(sessionId, 'Chat', 'chat'), engine })
afterEach(() => localStorage.clear())

it('keeps manual transport out of the persisted engine field on a pending chat', () => {
  expect(newPendingWorkspaceChat('manual', 'manual-pending')).toMatchObject({
    id: 'manual-pending',
    title: 'A abrir…',
    sessionId: '',
  })
  expect(newPendingWorkspaceChat('manual', 'manual-pending').engine).toBeUndefined()
  expect(newPendingWorkspaceChat('claude', 'cli-pending').engine).toBe('claude')
})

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
it('new chats use the preferred profile without replacing existing conversation accounts', async () => {
  const { saveCliAccountName, setCliDefaultAccount } = await import('../../../lib/engine/profiles')
  const id = 'account-123e4567-e89b-12d3-a456-426614174000'
  await saveCliAccountName('codex', 'Trabalho', id)
  await setCliDefaultAccount('codex', id)
  const result = await prepareNewChat(session, 'codex', 'preferred-chat')
  expect(result.chat.cliAccount).toBe(id)
  const claude = await prepareNewChat(session, 'claude', 'other-engine')
  expect(claude.chat.cliAccount).toBe('default')
})

it('starts the CLI profile lookup while the backend creates the session', async () => {
  const accountProfiles = vi.fn().mockResolvedValue([{ id: 'default', label: 'Predefinida', isDefault: true }])
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { accountProfiles, read: vi.fn().mockResolvedValue({ loggedIn: true, limitsObservedAt: Date.now(), limits: { secondary: { usedPercent: 10, windowMinutes: 10080, resetsAt: Date.now() / 1000 + 1000 } } }) } } })
  let finish!: (created: Session) => void
  const pending = new Promise<Session>((resolve) => { finish = resolve })
  try {
    const prepared = prepareNewChat(pending, 'codex', 'overlap')
    expect(accountProfiles).toHaveBeenCalledWith('codex', expect.any(Array))
    finish(session)
    expect((await prepared).chat).toMatchObject({ id: 'overlap', sessionId: session.id, cliAccount: 'default' })
  } finally { delete window.wharnessDesktop }
})
