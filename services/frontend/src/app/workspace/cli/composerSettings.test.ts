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
