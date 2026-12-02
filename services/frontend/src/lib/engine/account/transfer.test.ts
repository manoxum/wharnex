import { afterEach, expect, it, vi } from 'vitest'
import { transferCliAccount } from './transfer'
import { request } from '../../transport/http/apiRequest'

vi.mock('../../transport/http/apiRequest', () => ({ request: vi.fn().mockResolvedValue({ session_id: 'native' }) }))
afterEach(() => { delete window.wharnessDesktop; vi.clearAllMocks() })
const query = { engine: 'codex', from: 'default', to: 'account-target', projectPath: '/project', sessionId: 'native' }

it('uses the native Desktop transfer for indexed and paginated Codex conversations', async () => {
  const transferCodexSession = vi.fn().mockResolvedValue({ session_id: 'native' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { transferCodexSession } } })
  expect(await transferCliAccount('backend', query)).toEqual({ session_id: 'native' })
  expect(transferCodexSession).toHaveBeenCalledWith(query)
  expect(request).not.toHaveBeenCalled()
})

it('keeps Claude on the narrowly validated backend transcript transfer', async () => {
  await transferCliAccount('backend', { ...query, engine: 'claude' })
  expect(request).toHaveBeenCalledWith('/api/sessions/backend/cli-account-transfer', {
    method: 'POST', body: JSON.stringify({ engine: 'claude', from: 'default', to: 'account-target', session_id: 'native', human_confirmed: true }),
  })
})
