import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session, TerminalRunRequest } from '../../../types'
import { CliTerminal } from '../CliTerminal'
const captured = vi.hoisted(() => ({ requests: [] as Array<{ terminalID: string; enabled: boolean; runRequest?: TerminalRunRequest; onTerminalIDChange: (id: string) => void }> }))
vi.mock('../../terminal/workspace/InteractiveTerminal', () => ({ InteractiveTerminal: (props: { terminalID: string; enabled: boolean; runRequest?: TerminalRunRequest; onTerminalIDChange: (id: string) => void }) => { captured.requests.push(props); return <div data-testid="terminal">{props.terminalID}</div> } }))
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

it('checks ownership again after the remembered terminal expires', async () => {
  const read = vi.fn().mockResolvedValue({ session_id: ID, title: '' }); bridge(read)
  render(<CliTerminal {...props} terminalId="pty_expired"/>)
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1))
  read.mockResolvedValue({ session_id: ID, title: '', terminal_id: 'pty_original' })
  act(() => captured.requests.at(-1)!.onTerminalIDChange(''))
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(read.mock.calls[1][0]).toMatchObject({ recoverOwner: true })
  await waitFor(() => expect(screen.getByTestId('terminal').textContent).toBe('pty_original'))
  expect(captured.requests.every((item) => !item.runRequest)).toBe(true)
})
it('retries an owner lookup rather than launching another writer from the recovery button', async () => {
  const read = vi.fn().mockRejectedValueOnce(new Error('Daemon temporariamente indisponível.'))
    .mockResolvedValue({ session_id: ID, title: '', terminal_id: 'pty_original' }); bridge(read)
  render(<CliTerminal {...props}/>)
  fireEvent.click(await screen.findByRole('button', { name: 'Retomar sessão' }))
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(read.mock.calls[1][0]).toMatchObject({ recoverOwner: true })
  await waitFor(() => expect(screen.getByTestId('terminal').textContent).toBe('pty_original'))
  expect(captured.requests.every((item) => !item.runRequest)).toBe(true)
})
it('keeps intentional settings restart separate from ownership recovery', async () => {
  const read = vi.fn().mockResolvedValue({ session_id: ID, title: '' }); bridge(read)
  const view = render(<CliTerminal {...props} terminalId="pty_original" recoverRequest={1}/>)
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1))
  view.rerender(<CliTerminal {...props} terminalId="" recoverRequest={2} restartRequest={2}/>)
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(read.mock.calls[1][0]).not.toHaveProperty('recoverOwner')
  await waitFor(() => expect(captured.requests.at(-1)?.runRequest?.command).toContain(`resume ${ID}`))
})
it('verifies ownership of a human-selected native conversation before attaching', async () => {
  const read = vi.fn().mockRejectedValueOnce(new Error('Selecione a conversa nativa.'))
    .mockResolvedValue({ session_id: ID, title: '', terminal_id: 'pty_original' })
  bridge(read)
  Object.assign(window.wharnessDesktop!.cliUsage!, { nativeSessions: vi.fn().mockResolvedValue([{ session_id: ID, title: 'Composer' }]) })
  render(<CliTerminal {...props}/>)
  fireEvent.click(await screen.findByRole('button', { name: 'Escolher sessão guardada' }))
  await screen.findByRole('option', { name: 'Composer · 01a23af4' })
  fireEvent.change(screen.getByRole('combobox'), { target: { value: ID } })
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(read.mock.calls[1][0]).toMatchObject({ recoverOwner: true, sessionId: ID })
  await waitFor(() => expect(screen.getByTestId('terminal').textContent).toBe('pty_original'))
  expect(captured.requests.every((item) => !item.runRequest)).toBe(true)
})
it('does not launch a second writer when repeated recovery still finds an external owner', async () => {
  const read = vi.fn().mockRejectedValue(new Error('A conversa está aberta fora do terminal gerido por este Wharnex.')); bridge(read)
  render(<CliTerminal {...props}/>)
  fireEvent.click(await screen.findByRole('button', { name: 'Retomar sessão' }))
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(read.mock.calls.every(([query]) => query.recoverOwner)).toBe(true)
  expect(captured.requests.every((item) => !item.enabled && !item.runRequest)).toBe(true)
})

it('checks the original owner when composer delivery reports a missing terminal', async () => {
  const read = vi.fn().mockResolvedValue({ session_id: ID, title: '' }); bridge(read)
  const view = render(<CliTerminal {...props} terminalId="pty_duplicate" recoverRequest={1} restartRequest={1}/>)
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1))
  read.mockResolvedValue({ session_id: ID, title: '', terminal_id: 'pty_original' })
  view.rerender(<CliTerminal {...props} terminalId="pty_duplicate" recoverRequest={2} restartRequest={1}/>)
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  expect(read.mock.calls[1][0]).toMatchObject({ recoverOwner: true })
  await waitFor(() => expect(screen.getByTestId('terminal').textContent).toBe('pty_original'))
  expect(captured.requests.every((item) => !item.runRequest)).toBe(true)
})

it('applies a profile restart on first mount without trying to reattach the old CLI', async () => {
  const read = vi.fn((query: { recoverOwner?: boolean }) => {
    if (query.recoverOwner) throw new Error('Não foi possível religar o terminal original.')
    return Promise.resolve({ session_id: ID, title: '' })
  })
  bridge(read)
  render(<CliTerminal {...props} accountId="other" model="gpt-5-codex" recoverRequest={2} restartRequest={2}/>)
  await waitFor(() => expect(captured.requests.at(-1)?.runRequest?.command).toContain(`resume ${ID}`))
  expect(read).toHaveBeenCalledWith({ engine: 'codex', accountId: 'other', projectPath: '/project', sessionId: ID })
  expect(screen.queryByText(/Não foi possível religar/)).toBeNull()
})

it('reattaches a known Windows terminal without a Unix owner lookup and never launches another writer', async () => {
  const read=vi.fn().mockResolvedValue({session_id:ID,title:''}); bridge(read)
  Object.assign(window.wharnessDesktop!,{platform:'win32'})
  render(<CliTerminal {...props} terminalId="pty_windows_live"/> )
  await waitFor(()=>expect(read).toHaveBeenCalledTimes(1))
  expect(read.mock.calls[0][0]).not.toHaveProperty('recoverOwner')
  expect(screen.getByTestId('terminal').textContent).toBe('pty_windows_live')
  expect(captured.requests.every(item=>!item.runRequest)).toBe(true)
})
