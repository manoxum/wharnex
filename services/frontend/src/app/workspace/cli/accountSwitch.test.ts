import { expect, it, vi } from 'vitest'
import { createCliAccountSwitch } from './accountSwitch'
import { newWorkspaceChat } from '../../../lib/chat/history/workspaceMemory'

it.each(['codex', 'claude'] as const)('continues the %s conversation when changing account', async (engine) => {
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine, cliTerminalId: 'pty', cliSessionStarted: true, cliSessionId: '123e4567-e89b-12d3-a456-426614174000' }
  const updateChat = vi.fn()
  await createCliAccountSwitch({ chat, sessionId: 'backend', projectPath: '/project', closeTerminal: vi.fn().mockResolvedValue(undefined), transfer: vi.fn().mockResolvedValue({ session_id: chat.cliSessionId }), updateChat })('account-123e4567-e89b-12d3-a456-426614174001')
  expect(updateChat).toHaveBeenCalledWith('chat', '/project', expect.objectContaining({ cliSessionId: chat.cliSessionId, cliSessionStarted: true }))
})

it('copies native history after closing the old PTY and before changing the account', async () => {
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine: 'codex' as const, cliTerminalId: 'pty', cliSessionStarted: true, cliSessionId: 'native-id', cliResumeRequired: true }
  const order: string[] = []
  const transfer = vi.fn(async () => { order.push('copy'); return { session_id: 'native-id' } })
  const updateChat = vi.fn(() => { order.push('patch') })
  await createCliAccountSwitch({ chat, sessionId: 'backend', projectPath: '/project', closeTerminal: async () => { order.push('close') }, transfer, updateChat })('other')
  expect(order).toEqual(['close', 'copy', 'patch'])
  expect(transfer).toHaveBeenCalledWith('backend', { engine: 'codex', projectPath: '/project', from: 'default', to: 'other', sessionId: 'native-id' })
  expect(updateChat).toHaveBeenCalledWith('chat', '/project', expect.objectContaining({ cliResumeRequired: true, cliHold: undefined }))
})

it('keeps the original account when the native transfer fails', async () => {
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine: 'claude' as const, cliTerminalId: 'pty', cliSessionStarted: true }
  const updateChat = vi.fn()
  const change = createCliAccountSwitch({ chat, sessionId: 'backend', projectPath: '/project', closeTerminal: async () => undefined, transfer: vi.fn().mockRejectedValue(new Error('missing history')), updateChat })
  await expect(change('other')).rejects.toThrow('missing history')
  expect(updateChat).not.toHaveBeenCalled()
})

it('does not transfer history for an unused chat or close a PTY for the same account', async () => {
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine: 'codex' as const }
  const closeTerminal = vi.fn(), transfer = vi.fn(), updateChat = vi.fn()
  const change = createCliAccountSwitch({ chat, sessionId: 'backend', projectPath: '/project', closeTerminal, transfer, updateChat })
  await change('default')
  expect(updateChat).not.toHaveBeenCalled()
  await change('other')
  expect(transfer).not.toHaveBeenCalled()
  expect(closeTerminal).not.toHaveBeenCalled()
  expect(updateChat).toHaveBeenCalledWith('chat', '/project', expect.objectContaining({ cliSessionStarted: false }))
})

it('does not overwrite a chat that changed engines while its transfer was pending', async () => {
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine: 'codex' as const, cliSessionStarted: true }
  const updateChat = vi.fn()
  await createCliAccountSwitch({ chat, getChat: () => ({ ...chat, engine: 'claude' }), sessionId: 'backend', projectPath: '/project', closeTerminal: vi.fn(), transfer: vi.fn().mockResolvedValue({ session_id: 'native' }), updateChat })('other')
  expect(updateChat).not.toHaveBeenCalled()
})

it('serializes account switches even when the composer recreates its action factory', async () => {
  const chat = { ...newWorkspaceChat('backend', 'Chat', 'chat'), engine: 'codex' as const, cliSessionStarted: true }
  let finish!: (result: { session_id: string }) => void
  const transfer = vi.fn(() => new Promise<{ session_id: string }>((resolve) => { finish = resolve }))
  const input = { chat, sessionId: 'backend', projectPath: '/project', closeTerminal: vi.fn(), transfer, updateChat: vi.fn() }
  const first = createCliAccountSwitch(input)('one')
  await createCliAccountSwitch(input)('two')
  expect(transfer).toHaveBeenCalledTimes(1)
  finish({ session_id: 'native' })
  await first
  expect(input.updateChat).toHaveBeenCalledWith('chat', '/project', expect.objectContaining({ cliAccount: 'one' }))
})
