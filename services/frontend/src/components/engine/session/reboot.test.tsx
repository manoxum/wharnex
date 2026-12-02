import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Session, TerminalRunRequest } from '../../../types'
import { CliTerminal } from '../CliTerminal'
vi.mock('../../terminal/workspace/InteractiveTerminal', () => ({ InteractiveTerminal: ({ runRequest }: { runRequest?: TerminalRunRequest }) => <div data-testid="launch">{runRequest?.command}</div> }))
vi.mock('./useNativeSessionMetadata', () => ({ useNativeSessionMetadata: () => vi.fn() }))
vi.mock('../../../lib/engine/work', () => ({ useCliWorkObserver: () => ({ state: 'idle' }) }))
vi.mock('../work', () => ({ CliWorkCompletion: () => null }))
const SEED = '1ecb6779-9e60-4923-8d67-15615f384237'
const ID = '123e4567-e89b-12d3-a456-426614174000'
afterEach(() => { delete window.wharnessDesktop })
it('checks the native session before relaunching a rebooted chat with an old placeholder UUID', async () => {
  const sessionMetadata = vi.fn().mockResolvedValue({ session_id: ID, title: 'Trabalho' })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata } } })
  render(<CliTerminal chatId="reboot" session={{ id: 'backend', project_path: '/project' } as Session} engine="codex" sessionId={SEED} sessionStarted onTerminalId={vi.fn()} onError={vi.fn()}/>)
  await waitFor(() => expect(screen.getByTestId('launch').textContent).toContain(`resume ${ID}`))
  expect(screen.getByTestId('launch').textContent).not.toContain(SEED)
})
it('preserves an unidentified legacy chat until the human associates its exact native session', async () => {
  const item = { session_id: ID, title: 'Conversa recuperada' }
  const sessionMetadata = vi.fn().mockResolvedValue(undefined)
  const nativeSessions = vi.fn().mockResolvedValue([item])
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata, nativeSessions } } })
  const pin = vi.fn()
  render(<CliTerminal chatId="legacy-reboot" session={{ id: 'backend', project_path: '/project' } as Session} engine="codex" sessionId={SEED} sessionStarted onNativeSession={pin} onTerminalId={vi.fn()} onError={vi.fn()}/>)
  await screen.findByText(/Não foi possível identificar/)
  expect(screen.getByTestId('launch').textContent).toBe('')
  expect(pin).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Escolher sessão guardada' }))
  await screen.findByRole('option', { name: 'Conversa recuperada · 123e4567' })
  sessionMetadata.mockResolvedValue(item)
  fireEvent.change(screen.getByRole('combobox'), { target: { value: ID } })
  await waitFor(() => expect(screen.getByTestId('launch').textContent).toContain(`resume ${ID}`))
  expect(pin).toHaveBeenCalledWith({ session_id: ID, title: '' })
  expect(screen.getByTestId('launch').textContent).not.toContain('--last')
})
