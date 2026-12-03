import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session, TerminalRunRequest } from '../../../types'
import { CliTerminal } from '../CliTerminal'
const captured = vi.hoisted(() => ({ requests: [] as TerminalRunRequest[] }))
vi.mock('../../terminal/workspace/InteractiveTerminal', () => ({ InteractiveTerminal: (props: { runRequest?: TerminalRunRequest }) => { if (props.runRequest) captured.requests.push(props.runRequest); return null } }))
vi.mock('./useNativeSessionMetadata', () => ({ useNativeSessionMetadata: () => vi.fn() }))
vi.mock('../../../lib/engine/work', () => ({ useCliWorkObserver: () => ({ state: 'idle' }) }))
vi.mock('../work', () => ({ CliWorkCompletion: () => null }))
const ID = '01a23af4-d922-7272-b09a-da4119aa4483'
afterEach(() => { cleanup(); delete window.wharnessDesktop; captured.requests = [] })
it.each([false, true])('relaunches Claude before the first prompt without resuming a nonexistent conversation (previously pinned: %s)', async (pinned) => {
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata: vi.fn().mockResolvedValue(undefined) } } })
  render(<CliTerminal chatId="chat" session={{ id: 'backend', project_path: '/project' } as Session}
    engine="claude" sessionId={ID} sessionStarted resumeRequired={pinned} model="sonnet" onTerminalId={vi.fn()} onError={vi.fn()}/> )
  await waitFor(() => expect(captured.requests.length).toBeGreaterThan(0))
  const command = captured.requests.at(-1)!.command
  expect(command).toContain(`--session-id ${ID}`)
  expect(command).not.toContain('--resume')
})

it('resumes a conversation that native history confirms even before the next metadata poll', async () => {
  const read = vi.fn().mockResolvedValue({ session_id: ID, title: '' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata: read } } })
  render(<CliTerminal chatId="chat" session={{ id: 'backend', project_path: '/project' } as Session}
    engine="claude" sessionId={ID} sessionStarted onTerminalId={vi.fn()} onError={vi.fn()}/> )
  await waitFor(() => expect(captured.requests.length).toBeGreaterThan(0))
  expect(captured.requests.at(-1)!.command).toContain(`--resume ${ID}`)
  expect(read).toHaveBeenCalledWith({ engine: 'claude', accountId: 'default', projectPath: '/project', sessionId: ID })
})
