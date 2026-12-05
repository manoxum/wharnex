import { afterEach, expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import type { CliEngine } from '../../../lib/engine'
import type { CliUsage } from '../../../lib/engine/consumption/usage'
import { prepareNewChat } from './defaults'

const session = { id: 'new-session', project_path: '/project', chat_transport_mode: 'scraper' } as Session
const emptyUsage: CliUsage = { engine: 'claude', accountId: 'default', loggedIn: false,
  days: [], today: 0, last7d: 0, last30d: 0, scannedFiles: 0, truncated: false }

afterEach(() => {
  delete window.wharnessDesktop
  localStorage.clear()
})

function usageBridge(available?: CliEngine) {
  const read = vi.fn(async (engine: CliEngine): Promise<CliUsage> => ({
    ...emptyUsage, engine,
    loggedIn: true,
    limitsObservedAt: Date.now(),
    limits: { primary: null, secondary: { usedPercent: engine === available ? 20 : 100,
      windowMinutes: 10080, resetsAt: Date.now() / 1000 + 3600 } },
  }))
  const accountProfiles = vi.fn(async () => [{ id: 'default', label: 'Predefinida', isDefault: true }])
  Object.defineProperty(window, 'wharnessDesktop', {
    configurable: true, value: { cliUsage: { read, accountProfiles } },
  })
  return { read, accountProfiles }
}

it.each(['claude', 'codex'] as const)('opens WHX when %s and the other CLI have no quota', async (engine) => {
  usageBridge()
  const result = await prepareNewChat(session, engine, 'new-chat')
  expect(result.session).toBe(session)
  expect(result.chat).toMatchObject({ id: 'new-chat', sessionId: session.id, engine: 'whx' })
  expect(result.chat.cliAccount).toBeUndefined()
  expect(result.chat.cliSessionId).toBeUndefined()
})

it.each(['claude', 'codex'] as const)('uses the available alternative when %s is exhausted', async (engine) => {
  const alternative = engine === 'claude' ? 'codex' : 'claude'
  usageBridge(alternative)
  const result = await prepareNewChat(session, engine, 'new-chat')
  expect(result.chat).toMatchObject({ engine: alternative, cliAccount: 'default' })
})

it('keeps an available remembered engine without consulting the alternative', async () => {
  const bridge = usageBridge('claude')
  expect((await prepareNewChat(session, 'claude', 'new-chat')).chat.engine).toBe('claude')
  expect(bridge.accountProfiles).toHaveBeenCalledTimes(1)
})

it.each(['signed-out', 'unknown', 'unreadable', 'discovery-failed'])('opens WHX for %s CLI accounts', async (state) => {
  const bridge = usageBridge()
  if (state === 'discovery-failed') bridge.accountProfiles.mockRejectedValue(new Error('offline'))
  else if (state === 'unreadable') bridge.read.mockRejectedValue(new Error('offline'))
  else bridge.read.mockResolvedValue({ ...emptyUsage, loggedIn: state !== 'signed-out', limitsObservedAt: Date.now() })
  expect((await prepareNewChat(session, 'claude', 'new-chat')).chat.engine).toBe('whx')
})

it.each(['manual', 'whx'] as const)('does not inspect CLI accounts for explicit %s creation', async (engine) => {
  const bridge = usageBridge('codex')
  const transport = { setChatTransportMode: vi.fn().mockResolvedValue({ ...session, chat_transport_mode: 'manual' }) }
  await prepareNewChat(session, engine, 'new-chat', transport)
  expect(bridge.read).not.toHaveBeenCalled()
  expect(bridge.accountProfiles).not.toHaveBeenCalled()
})

it('preserves backend creation failures', async () => {
  usageBridge()
  await expect(prepareNewChat(Promise.reject(new Error('backend offline')), 'claude', 'new-chat')).rejects.toThrow('backend offline')
})
