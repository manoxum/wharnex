import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session, TerminalRunRequest } from '../../../types'
import { CliTerminal } from '../CliTerminal'
const captured = vi.hoisted(() => ({ requests: [] as Array<{ terminalID: string; enabled: boolean; runRequest?: TerminalRunRequest }> }))
vi.mock('../../terminal/workspace/InteractiveTerminal', () => ({ InteractiveTerminal: (props: { terminalID: string; enabled: boolean; runRequest?: TerminalRunRequest }) => { captured.requests.push(props); return <div data-testid="terminal">{props.terminalID}</div> } }))
vi.mock('./useNativeSessionMetadata', () => ({ useNativeSessionMetadata: () => vi.fn() }))
vi.mock('../../../lib/engine/work', () => ({ useCliWorkObserver: () => ({ state: 'idle' }) }))
vi.mock('../work', () => ({ CliWorkCompletion: () => null }))
const ID = '01a23af4-d922-7272-b09a-da4119aa4483'
const props = { chatId: 'chat', session: { id: 'backend', project_path: '/project' } as Session, engine: 'codex' as const,
  sessionId: ID, sessionStarted: true, resumeRequired: true, onTerminalId: vi.fn(), onError: vi.fn() }
afterEach(() => { delete window.wharnessDesktop; captured.requests = []; vi.clearAllMocks() })
function bridge(read: ReturnType<typeof vi.fn>) {
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata: read } } })
}
it.each(['', 'pty_inaccessible_duplicate'])('reattaches the live original when remembered ID is %s without launching a second writer', async (terminalId) => {
  const read = vi.fn().mockResolvedValue({ session_id: ID, title: 'Composer', terminal_id: 'pty_original' }); bridge(read)
  render(<CliTerminal {...props} terminalId={terminalId}/>)
  await waitFor(() => expect(screen.getByTestId('terminal').textContent).toBe('pty_original'))
  expect(read).toHaveBeenCalledWith(expect.objectContaining({ sessionId: ID, accountId: 'default', projectPath: '/project', recoverOwner: true }))
  expect(props.onTerminalId).toHaveBeenCalledWith('pty_original')
  expect(captured.requests.every((item) => !item.runRequest)).toBe(true)
  expect(captured.requests.filter((item) => item.enabled).every((item) => item.terminalID === 'pty_original' || item.terminalID === terminalId)).toBe(true)
})
it('does not create a shell or resume while ownership lookup is pending', async () => {
  let finish!: (value: { session_id: string; title: string; terminal_id: string }) => void
  bridge(vi.fn(() => new Promise((resolve) => { finish = resolve })))
  render(<CliTerminal {...props}/>)
  expect(captured.requests.every((item) => !item.enabled && !item.runRequest)).toBe(true)
  finish({ session_id: ID, title: '', terminal_id: 'pty_original' })
  await screen.findByTestId('terminal')
})
it('preserves an external writer without starting another process', async () => {
  bridge(vi.fn().mockRejectedValue(new Error('A conversa está aberta fora do terminal gerido por este Wharnex.')))
  render(<CliTerminal {...props}/>)
  await screen.findByText(/fora do terminal/)
  expect(captured.requests.every((item) => !item.enabled && !item.runRequest)).toBe(true)
})
it('discards a late owner result after unmount', async () => {
  let finish!: (value: { session_id: string; title: string; terminal_id: string }) => void
  bridge(vi.fn(() => new Promise((resolve) => { finish = resolve })))
  const view = render(<CliTerminal {...props}/>); view.unmount()
  finish({ session_id: ID, title: '', terminal_id: 'pty_original' })
  await Promise.resolve()
  expect(props.onTerminalId).not.toHaveBeenCalled()
})

it('keeps a known live attachment usable when an older daemon cannot locate its owner', async () => {
  bridge(vi.fn().mockRejectedValue(new Error('Atualize o serviço de terminais.')))
  render(<CliTerminal {...props} terminalId="pty_known_live"/>)
  await waitFor(() => expect(props.onError).toHaveBeenCalled())
  expect(screen.getByTestId('terminal').textContent).toBe('pty_known_live')
  expect(captured.requests.every((item) => item.enabled && !item.runRequest)).toBe(true)
  expect(screen.queryByText('Retomar sessão')).toBeNull()
})
