import { describe, expect, it, vi } from 'vitest'
import { createCliTerminalSettingsActions } from './terminalSettingsActions'

describe('CLI terminal settings actions', () => {
  it('changes model and clears an incompatible effort in the same restart', () => {
    const closeTerminal = vi.fn(async () => undefined)
    const updateChat = vi.fn()
    const actions = createCliTerminalSettingsActions({
      chatId: 'chat-1', projectPath: '/project', sessionId: 'session-1', terminalId: 'terminal-1', closeTerminal, updateChat,
    })

    actions.model('gpt-5-codex', '')

    expect(closeTerminal).toHaveBeenCalledWith('session-1', 'terminal-1')
    expect(updateChat).toHaveBeenCalledWith('chat-1', '/project', expect.objectContaining({
      cliModel: 'gpt-5-codex', cliEffort: '', cliTerminalId: '', cliRecoverRequest: expect.any(Number), cliRestartRequest: expect.any(Number),
    }))
  })

  it('keeps the current effort when a model selection does not request a reset', () => {
    const updateChat = vi.fn()
    const actions = createCliTerminalSettingsActions({
      chatId: 'chat-1', projectPath: '/project', sessionId: 'session-1', updateChat, closeTerminal: async () => undefined,
    })

    actions.model('gpt-6-luna')

    const patch = updateChat.mock.calls[0][2]
    expect(patch).toMatchObject({ cliModel: 'gpt-6-luna', cliTerminalId: '' })
    expect(patch).not.toHaveProperty('cliEffort')
    expect(patch.cliRestartRequest).toBe(patch.cliRecoverRequest)
  })
})
