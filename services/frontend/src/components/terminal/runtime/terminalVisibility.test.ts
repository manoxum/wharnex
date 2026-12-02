import { describe, expect, it, vi } from 'vitest'
import { refreshVisibleTerminal } from './terminalVisibility'

describe('terminal visibility', () => {
  it('never fits a hidden terminal to zero-sized geometry', () => {
    const fit = { fit: vi.fn() }
    const terminal = { rows: 40, refresh: vi.fn() }
    const root = document.createElement('div')
    refreshVisibleTerminal(root, terminal as never, fit as never)
    expect(fit.fit).not.toHaveBeenCalled()
    expect(terminal.refresh).not.toHaveBeenCalled()
  })
  it('repaints the whole existing screen on return even when dimensions match', () => {
    const fit = { fit: vi.fn() }
    const terminal = { rows: 40, refresh: vi.fn() }
    const root = document.createElement('div')
    Object.defineProperties(root, { clientWidth: { value: 800 }, clientHeight: { value: 600 } })
    refreshVisibleTerminal(root, terminal as never, fit as never)
    refreshVisibleTerminal(root, terminal as never, fit as never)
    expect(fit.fit).toHaveBeenCalledTimes(2)
    expect(terminal.refresh).toHaveBeenNthCalledWith(2, 0, 39)
  })
})
