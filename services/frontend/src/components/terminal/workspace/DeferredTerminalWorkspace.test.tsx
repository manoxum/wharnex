import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TerminalWorkspace } from '..'
import { saveTerminalWorkspace } from './terminalWorkspaceState'
import type { Session } from '../../../types'

const loaded = vi.hoisted(() => vi.fn())
vi.mock('./TerminalWorkspace', () => {
  loaded()
  return { TerminalWorkspace: ({ visible }: { visible: boolean }) => <div data-testid="host-terminal" data-visible={String(visible)}/> }
})

const props = { session: { id: 'session', project_path: '/project' } as Session, height: 300, onHeight: vi.fn(), onError: vi.fn() }
afterEach(() => localStorage.clear())

it('defers the terminal module until the workbench opens and retains the panel when collapsed', async () => {
  const view = render(<TerminalWorkspace {...props} visible={false}/>)
  expect(loaded).not.toHaveBeenCalled()
  expect(screen.queryByTestId('host-terminal')).toBeNull()

  view.rerender(<TerminalWorkspace {...props} visible/>)
  const terminal = await screen.findByTestId('host-terminal')
  expect(loaded).toHaveBeenCalledTimes(1)
  view.rerender(<TerminalWorkspace {...props} visible={false}/>)
  expect(screen.getByTestId('host-terminal')).toBe(terminal)
  expect(terminal.dataset.visible).toBe('false')
})

it('restores a known PTY even when the panel starts collapsed', async () => {
  saveTerminalWorkspace(props.session.project_path, {
    activeID: 1, nextID: 2, tabs: [{ id: 1, terminalID: 'pty_remembered', label: 'Terminal', cwd: '.', history: '', viewportY: 0 }],
  })
  render(<TerminalWorkspace {...props} visible={false}/>)
  expect((await screen.findByTestId('host-terminal')).dataset.visible).toBe('false')
})
