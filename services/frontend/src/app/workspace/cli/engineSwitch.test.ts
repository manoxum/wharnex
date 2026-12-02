import { expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import { freshCliSessionId, prepareEngineSwitch } from './engineSwitch'
import { newWorkspaceChat } from '../../../lib/chat'
it('never invents a Codex native identity when creating or switching engines', async () => {
  expect(freshCliSessionId('codex')).toBeUndefined()
  expect(freshCliSessionId('claude')).toMatch(/^[a-f0-9-]{36}$/)
  const transport = { cliTranscript: vi.fn(), cliAttachment: vi.fn(), closeTerminal: vi.fn().mockResolvedValue({}) }
  const result = await prepareEngineSwitch({ chat: { ...newWorkspaceChat('backend'), cliTerminalId: 'old' }, session: { id: 'backend', project_path: '/project' } as Session, from: 'claude', to: 'codex', items: [] }, transport)
  expect(result.patch).toMatchObject({ engine: 'codex', cliSessionId: undefined, cliSessionStarted: false, cliResumeRequired: false })
  expect(transport.closeTerminal).toHaveBeenCalledWith('backend', 'old')
})
