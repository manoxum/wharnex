import { beforeEach, expect, it, vi } from 'vitest'
import { rejectReplacedTerminal } from './terminalAttachment'
import { observeTerminalGeneration } from '../workspace/terminalWorkspaceState'

beforeEach(() => { localStorage.clear(); observeTerminalGeneration('old-daemon') })
it('never closes an exact live original PTY when the renderer remembered an older daemon', async () => {
  const close = vi.fn()
  expect(await rejectReplacedTerminal({ terminal_id: 'pty_original', target: 'host', generation: 'new-daemon' }, 'pty_original', close)).toBe(false)
  expect(close).not.toHaveBeenCalled()
})
it('rejects a replacement shell when its generation invalidates the requested identity', async () => {
  const close = vi.fn().mockResolvedValue(undefined)
  expect(await rejectReplacedTerminal({ terminal_id: 'pty_replacement', target: 'host', generation: 'new-daemon' }, 'pty_old', close)).toBe(true)
  expect(close).toHaveBeenCalledWith('pty_replacement')
})
