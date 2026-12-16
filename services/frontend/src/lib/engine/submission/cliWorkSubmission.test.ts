import { afterEach, expect, it, vi } from 'vitest'
import type { GitOverview } from '../../../types'
import { newWorkspaceChat } from '../../chat/history/workspaceMemory'
import { api } from '../../transport/http/api'
import { bindCliWork, readCliWork, receiveCliWork } from '../work/store'
import { submitCliComposerMessage } from './cliSubmission'
const overview: GitOverview = { project_path: '/project', repository: '', repositories: [], available: true, commit_mode: 'auto', detached: false, has_identity: true,
  branches: [], remotes: [], tags: [], commits: [], pending: [], working: { clean: true, stageable_count: 0, files: [] } }
afterEach(() => vi.restoreAllMocks())
it.each(['/home/user/.wharnex/project', '/project/.harness'])('submits a tracked request with the registry under %s', async (stateDirectory) => {
  vi.spyOn(api, 'gitOverview').mockResolvedValue(overview)
  vi.spyOn(api, 'gitHead').mockResolvedValue({ detached: false, commit_sha: '1'.repeat(40) })
  const chat = { ...newWorkspaceChat('backend', 'Chat', stateDirectory.endsWith('.harness') ? 'tracked-deferred' : 'tracked-submission'), engine: 'codex' as const, cliTerminalId: 'pty' }
  const scope = { chatId: chat.id, engine: chat.engine }
  bindCliWork(scope, 'native')
  receiveCliWork(scope, 'native', { state: 'idle', completed: true, at: new Date().toISOString(), cycleAt: '', summary: 'Previous work', summaryTruncated: false, tasksAt: '', tasks: [{ id: 'one', title: 'Old task', status: 'completed', source: 'update_plan' }] })
  const sent: string[] = [], appendChatItem = vi.fn()
  const filePath = `${stateDirectory}/cli-attachments/${chat.id}/20261202-155000.000-wharnex-tasks.json`
  await submitCliComposerMessage({ chat, session: { id: 'backend', project_path: '/project', context: {} }, message: 'New request', attachments: [], projectFiles: [], trackWork: true,
    currentTerminalId: () => 'pty', saveAttachment: async () => filePath, persistAttachments: async () => [], writeTerminal: async (_id, text) => {
      expect(readCliWork(scope).tasks).toEqual([]); sent.push(text)
    }, knownProjects: async () => [], projectTasks: async () => [], updateChat: vi.fn(), appendChatItem, setError: vi.fn() })
  expect(sent.join('')).toContain('clear the old task list before starting this request')
  expect(sent.join('')).toContain(JSON.stringify(filePath))
  expect(appendChatItem.mock.calls[0][2].text).toBe('New request')
  expect(readCliWork(scope).baseline?.repositories[0].head).toBe('1'.repeat(40))
})
