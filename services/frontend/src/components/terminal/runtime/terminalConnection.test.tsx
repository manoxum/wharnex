import { act, render, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import { InteractiveTerminal } from '../workspace/InteractiveTerminal'
import { api } from '../../../lib/transport/http/api'
const capture = vi.hoisted(() => ({ attachment: vi.fn() }))
vi.mock('./terminalAttachment', () => ({ rejectReplacedTerminal: capture.attachment }))
vi.mock('@xterm/xterm', () => ({ Terminal: class {
  cols = 80; rows = 24; buffer = { active: { viewportY: 0 } }
  loadAddon() {} open() {} write() {} writeln() {} focus() {} dispose() {}
  onData() { return { dispose() {} } }
  onResize() { return { dispose() {} } }
  onScroll() { return { dispose() {} } }
} }))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit() {} } }))
vi.mock('../../../lib/transport/http/api', () => ({ APIError: class extends Error {}, api: {
  openTerminal: vi.fn(), terminalInput: vi.fn(), resizeTerminal: vi.fn(), closeTerminal: vi.fn(), terminalEventsURL: vi.fn(),
} }))
vi.mock('../../../lib/transport/http/liveEventStream', () => ({ openLiveEventStream: () => ({ close: vi.fn() }) }))
const session = { id: 'backend', project_path: '/project' } as Session
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.openTerminal).mockResolvedValue({ terminal_id: 'pty_original', target: 'host' })
  vi.mocked(api.resizeTerminal).mockResolvedValue(undefined)
  capture.attachment.mockResolvedValue(false)
})
it('cannot open a shell while the owning chat is checking native ownership', async () => {
  const props = { session, height: 300, onError: vi.fn(), terminalID: 'pty_original' }
  const view = render(<InteractiveTerminal {...props} enabled={false}/>)
  await act(async () => { await Promise.resolve() })
  expect(api.openTerminal).not.toHaveBeenCalled()
  view.rerender(<InteractiveTerminal {...props} enabled/>)
  await waitFor(() => expect(api.terminalEventsURL).toHaveBeenCalled())
  expect(api.openTerminal).toHaveBeenCalledTimes(1)
})
it('discards an attachment result that arrives after its renderer was released', async () => {
  let finish!: (value: boolean) => void
  capture.attachment.mockImplementation(() => new Promise<boolean>((resolve) => { finish = resolve }))
  const reported = vi.fn()
  const view = render(<InteractiveTerminal session={session} height={300} onError={vi.fn()} terminalID="pty_original" onTerminalIDChange={reported}/>)
  await waitFor(() => expect(capture.attachment).toHaveBeenCalled())
  view.unmount()
  await act(async () => { finish(false) })
  expect(reported).not.toHaveBeenCalled()
  expect(api.terminalEventsURL).not.toHaveBeenCalled()
})
