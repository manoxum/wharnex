import { expect, it, vi } from 'vitest'
import { newWorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import { createCliComposerSettings } from './composerSettings'

it('applies the composer draft with one terminal close and one persisted patch', async () => {
  const closeTerminal = vi.fn(), transfer = vi.fn(), updateChat = vi.fn()
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine: 'codex' as const, cliTerminalId: 'pty', cliSessionStarted: true, cliResumeRequired: true }
  const actions = createCliComposerSettings({ chat, sessionId: 'backend', projectPath: '/project', closeTerminal, transfer, updateChat, onError: vi.fn() })
  await actions.onCliSettings({ account: 'default', model: 'model-id', effort: 'high' })
  expect(closeTerminal).toHaveBeenCalledTimes(1)
  expect(transfer).not.toHaveBeenCalled()
  expect(updateChat).toHaveBeenCalledTimes(1)
  expect(updateChat).toHaveBeenCalledWith('chat', '/project', expect.objectContaining({ cliModel: 'model-id', cliEffort: 'high', cliAccount: 'default', cliTerminalId: '', cliResumeRequired: true }))
})

it('reports a failed application without committing any draft settings', async () => {
  const updateChat = vi.fn(), onError = vi.fn()
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine: 'codex' as const, cliTerminalId: 'pty' }
  const actions = createCliComposerSettings({ chat, sessionId: 'backend', projectPath: '/project', closeTerminal: vi.fn().mockRejectedValue(new Error('Terminal indisponível')), transfer: vi.fn(), updateChat, onError })
  await expect(actions.onCliSettings({ account: 'default', model: 'model-id', effort: 'high' })).rejects.toThrow('Terminal indisponível')
  expect(updateChat).not.toHaveBeenCalled()
  expect(onError).toHaveBeenCalledWith(expect.stringContaining('Terminal indisponível'))
})

it('applies settings to an unused Codex PTY without transferring another chat from the project', async () => {
  const closeTerminal = vi.fn(), transfer = vi.fn().mockResolvedValue({ session_id: 'other-chat' }), updateChat = vi.fn()
  const chat = { ...newWorkspaceChat('backend', 'Novo chat', 'fresh'), engine: 'codex' as const, cliTerminalId: 'pty_fresh', cliSessionStarted: true }
  const actions = createCliComposerSettings({ chat, sessionId: 'backend', projectPath: '/project', closeTerminal, transfer, updateChat, onError: vi.fn() })

  await actions.onCliSettings({ account: 'other', model: 'model-id', effort: 'high' })

  expect(closeTerminal).toHaveBeenCalledWith('backend', 'pty_fresh')
  expect(transfer).not.toHaveBeenCalled()
  const [chatId, projectPath, patch] = updateChat.mock.calls[0]
  expect([chatId, projectPath]).toEqual(['fresh', '/project'])
  expect(patch).toMatchObject({ cliAccount: 'other', cliModel: 'model-id', cliSessionStarted: false, cliResumeRequired: false, cliRestartRequest: expect.any(Number) })
  expect(patch.cliRestartRequest).toBe(patch.cliRecoverRequest)
})

it('restarts the active account explicitly so an older CLI can load the quota collector', async () => {
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'quota-chat'), engine: 'claude' as const,
    cliTerminalId: 'pty', cliSessionId: '123e4567-e89b-12d3-a456-426614174000', cliSessionStarted: true, cliResumeRequired: true }
  const closeTerminal = vi.fn().mockResolvedValue(undefined)
  const updateChat = vi.fn()
  const actions = createCliComposerSettings({ chat, projectPath: '/project', sessionId: 'backend', closeTerminal, transfer: vi.fn(), updateChat, onError: vi.fn() })
  actions.onCliAccount('default')
  await vi.waitFor(() => expect(updateChat).toHaveBeenCalledWith('quota-chat', '/project', expect.objectContaining({
    cliResumeRequired: true, cliRestartRequest: expect.any(Number),
  })))
  expect({ ...chat, ...updateChat.mock.calls[0][2] }.cliSessionId).toBe(chat.cliSessionId)
  expect(closeTerminal).toHaveBeenCalledExactlyOnceWith('backend', 'pty')
})
