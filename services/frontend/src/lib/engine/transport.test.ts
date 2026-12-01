import { describe, expect, it, vi } from 'vitest'
import { preparePlannerPrompt, transportPlannerContinuation } from './transport'
import { durableWorkspaceChat, mergeDurableWorkspaceChats, newWorkspaceChat } from '../chat/history/workspaceMemory'
import type { Session } from '../../types'

const request: Parameters<WharnessDesktopBridge['chatgpt']['preparePrompt']>[0] = { cacheKey: 'chat', sessionId: 'session', requestId: 'req_20261012T093000_1adfea24039ba474', text: 'Bundle bootstrap', attachments: [], projectPath: '/project' }
function bridgeFixture() {
  const prepare = vi.fn().mockResolvedValue({ submitted: true })
  const bridge = { chatgpt: { preparePrompt: prepare } }
  return { prepare, bridge }
}
describe('planner transport', () => {
  it('always prepares planner prompts through the ChatGPT transport', async () => {
    const { bridge, prepare } = bridgeFixture()
    const chat = newWorkspaceChat('session', 'Test', 'chat')
    await preparePlannerPrompt(bridge as unknown as WharnessDesktopBridge, chat, request)
    expect(prepare).toHaveBeenCalledWith(request)
  })
  it('persists the CLI engine choice in the existing durable chat record', () => {
    const chat = { ...newWorkspaceChat('session', 'Claude', 'chat'), engine: 'claude' as const, cliPermission: 'ask' as const, cliAccount: 'default' }
    const record = durableWorkspaceChat('/project', chat)
    expect(record.extra).toMatchObject({ engine: 'claude', cliPermission: 'ask' })
    expect(mergeDurableWorkspaceChats([], [record])[0]).toMatchObject(chat)
  })
  it('keeps continuation bundles with the same request identity', async () => {
    const { bridge, prepare } = bridgeFixture()
    const session = { id: 'session', project_path: '/project', last_request_id: request.requestId, last_manual_prompt: 'Follow-up bundle', pending_manual_request_ids: [request.requestId], context: { manifest: { sha256: 'hash' } } } as Session
    await transportPlannerContinuation({ bridge: bridge as unknown as WharnessDesktopBridge, session, chat: newWorkspaceChat('session', 'Test', 'chat'), artifacts: [], includeContext: true })
    expect(prepare).toHaveBeenCalledWith(expect.objectContaining({ requestId: request.requestId, projectPath: '/project', includeContext: true }))
  })
})
