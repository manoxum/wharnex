import { describe, expect, it, vi } from 'vitest'
import type { Terminal } from '@xterm/xterm'
import { terminalClipboardShortcut } from './terminalClipboard'

function press(init: KeyboardEventInit & { key: string }) {
  const terminal = { selectAll: vi.fn(), getSelection: () => '', paste: vi.fn() } as unknown as Terminal
  const event = new KeyboardEvent('keydown', { cancelable: true, ...init })
  terminalClipboardShortcut(terminal, vi.fn(), () => true)(event)
  return { terminal, event }
}

describe('terminal select all', () => {
  it('selects the buffer with Ctrl+Shift+A and Cmd+A', () => {
    for (const init of [{ key: 'A', ctrlKey: true, shiftKey: true }, { key: 'a', metaKey: true }]) {
      const { terminal, event } = press(init)
      expect(terminal.selectAll).toHaveBeenCalledOnce()
      expect(event.defaultPrevented).toBe(true)
    }
  })
  it('leaves plain Ctrl+A to the shell', () => {
    const { terminal, event } = press({ key: 'a', ctrlKey: true })
    expect(terminal.selectAll).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })
})
