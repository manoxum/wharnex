import { render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CliTerminal } from '../CliTerminal'
import { api } from '../../../lib/transport/http/api'
import { observeTerminalGeneration } from '../../terminal/workspace/terminalWorkspaceState'
import type { Session } from '../../../types'

vi.mock('@xterm/xterm', () => ({ Terminal: class {
  cols = 80; rows = 24; buffer = { active: { viewportY: 0 } }
  loadAddon() {} open() {} write() {} writeln() {} focus() {} dispose() {}
  onData() { return { dispose() {} } }
  onResize() { return { dispose() {} } }
  onScroll() { return { dispose() {} } }
} }))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit() {} } }))
vi.mock('../../../lib/transport/http/api', () => ({
  APIError: class extends Error {},
  api: { openTerminal: vi.fn(), terminalInput: vi.fn(), resizeTerminal: vi.fn(), closeTerminal: vi.fn(), terminalEventsURL: vi.fn() },
}))
vi.mock('../../../lib/transport/http/liveEventStream', () => ({ openLiveEventStream: () => {
  const stream = { close: vi.fn(), onmessage: undefined as undefined | ((event: { data: string }) => void) }
  queueMicrotask(() => stream.onmessage?.({ data: JSON.stringify({ type: 'ready' }) }))
  return stream
} }))
vi.mock('../work', () => ({ CliWorkCompletion: () => null }))
vi.mock('../../../lib/engine/work', () => ({ useCliWorkObserver: () => ({ state: 'idle' }) }))
vi.mock('../activity', () => ({ useTerminalActivity: () => ({ output() {}, native() {}, closed() {} }) }))
vi.mock('../interaction', () => ({ QuestionToolbar: () => null, useQuestionInteraction: () => ({}) }))
vi.mock('./useNativeSessionMetadata', () => ({ useNativeSessionMetadata: () => vi.fn() }))

const nativeId = 'd308b273-3cc6-4481-8bb3-f55f8b3ccfc8'
const session = { id: 'backend-session', project_path: '/project' } as Session
const metadata = vi.fn()
function mount() {
  const onTerminalId = vi.fn()
  const view = render(<CliTerminal chatId="chat" session={session} engine="codex" sessionId={nativeId}
    sessionStarted resumeRequired terminalId="pty-before-reboot" onTerminalId={onTerminalId} onError={vi.fn()}/>)
  return { ...view, onTerminalId }
}
function launchCommands() {
  return vi.mocked(api.terminalInput).mock.calls.map(([, , input]) => {
    const encoded = input.match(/printf %s '([^']+)'/)
    return encoded ? atob(encoded[1]) : input
  })
}
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear()
  observeTerminalGeneration('before-reboot')
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { sessionMetadata: metadata } } })
  metadata.mockResolvedValue({ session_id: nativeId, title: 'Work' })
  vi.mocked(api.openTerminal).mockResolvedValue({ terminal_id: 'pty-recovered', target: 'host', generation: 'after-reboot' })
  vi.mocked(api.terminalInput).mockResolvedValue(undefined)
  vi.mocked(api.resizeTerminal).mockResolvedValue(undefined)
  vi.mocked(api.closeTerminal).mockResolvedValue(undefined)
})

describe('Codex CLI reboot recovery', () => {
  it.each([
    ['changed generation', 'after-reboot'], ['unknown generation', ''], ['one expired PTY', 'before-reboot'],
  ])('resumes the exact native session automatically after %s', async (_, generation) => {
    vi.mocked(api.openTerminal).mockResolvedValue({ terminal_id: 'pty-recovered', target: 'host', generation })
    vi.mocked(api.openTerminal).mockRejectedValueOnce({ status: 410, data: { detail: { generation } } })
    const { onTerminalId } = mount()
    await waitFor(() => expect(launchCommands()).toHaveLength(1))
    expect(onTerminalId).toHaveBeenCalledWith('')
    expect(api.openTerminal).toHaveBeenCalledTimes(2)
    expect(api.openTerminal).toHaveBeenLastCalledWith(session.id, expect.objectContaining({ terminal_id: undefined }), 'host', true)
    expect(launchCommands()[0]).toContain(`codex resume ${nativeId}`)
    expect(launchCommands()[0]).not.toContain('npm install')
    expect(metadata).toHaveBeenCalledWith(expect.objectContaining({ sessionId: nativeId, accountId: 'default', projectPath: '/project' }))
  })
  it('recovers when a successful attachment first reveals the new daemon generation', async () => {
    mount()
    await waitFor(() => expect(launchCommands()).toHaveLength(1))
    expect(launchCommands()[0]).toContain(`codex resume ${nativeId}`)
    expect(api.openTerminal).toHaveBeenCalledTimes(2)
  })
  it('waits for the sidecar to become available without discarding a live PTY', async () => {
    vi.mocked(api.openTerminal).mockResolvedValue({ terminal_id: 'pty-before-reboot', target: 'host', generation: 'before-reboot' })
    vi.mocked(api.openTerminal).mockRejectedValueOnce({ status: 503, data: { error: { code: 'terminal_daemon_unavailable' } } })
    const { onTerminalId } = mount()
    await waitFor(() => expect(api.resizeTerminal).toHaveBeenCalled(), { timeout: 1500 })
    expect(api.openTerminal).toHaveBeenCalledTimes(2)
    expect(api.openTerminal).toHaveBeenLastCalledWith(session.id, expect.objectContaining({ terminal_id: 'pty-before-reboot' }), 'host', true)
    expect(onTerminalId).not.toHaveBeenCalledWith('')
    expect(api.terminalInput).not.toHaveBeenCalled()
  })
  it('preserves the chat without starting a fresh conversation when native identity is missing', async () => {
    metadata.mockResolvedValue(undefined)
    const { findByText } = mount()
    await findByText(/A sessão Codex guardada não foi encontrada/)
    expect(api.terminalInput).not.toHaveBeenCalled()
  })
  it('reattaches an existing live PTY without relaunching or updating the CLI', async () => {
    vi.mocked(api.openTerminal).mockResolvedValue({ terminal_id: 'pty-before-reboot', target: 'host', generation: 'before-reboot' })
    mount()
    await waitFor(() => expect(api.resizeTerminal).toHaveBeenCalled())
    expect(api.openTerminal).toHaveBeenCalledTimes(1)
    expect(api.terminalInput).not.toHaveBeenCalled()
    expect(api.closeTerminal).not.toHaveBeenCalled()
  })
})
