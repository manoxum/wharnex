import { StrictMode } from 'react'
import { setLocalePreference } from '../../../lib/workspace/localization'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import { TerminalWorkspace } from './TerminalWorkspace'
import { loadTerminalWorkspace, saveTerminalWorkspace } from './terminalWorkspaceState'
import { publishTerminalRuntime } from '../runtime/terminalRuntime'

vi.mock('../runtime/terminalRuntime', () => ({ publishTerminalRuntime: vi.fn() }))

vi.mock('./InteractiveTerminal', () => ({
  InteractiveTerminal: ({ visible, reconnectNonce, session: terminalSession, cwd, runRequest, onTerminalIDChange, onStatusChange }: { visible?: boolean; reconnectNonce?: number; session: Session; cwd?: string; runRequest?: { command: string }; onTerminalIDChange?: (id: string) => void; onStatusChange?: (status: 'connected') => void }) => <div data-testid="terminal-instance" data-visible={visible ? 'yes' : 'no'} data-reconnect={reconnectNonce} data-session={terminalSession.id} data-command={runRequest?.command} data-cwd={cwd}><button onClick={() => onTerminalIDChange?.('')}>Expire</button><button onClick={() => { onTerminalIDChange?.('pty_live'); onStatusChange?.('connected') }}>Connect</button></div>,
}))

const session = { id: 'ses_multi', project_path: '/tmp/project' } as Session

describe('TerminalWorkspace', () => {
  // Tabs persist per project in localStorage so shells survive app reloads.
  // Every test uses the same project, so each must start from an empty
  // workspace or it inherits the tabs an earlier test opened.
  beforeEach(() => { localStorage.clear(); setLocalePreference('pt'); vi.mocked(publishTerminalRuntime).mockClear() })

  it('publishes live terminal identity to the parent workspace without exposing scrollback', async () => {
    render(<TerminalWorkspace session={session} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} />)
    fireEvent.click(screen.getByText('Connect'))
    await waitFor(() => expect(publishTerminalRuntime).toHaveBeenLastCalledWith(session.project_path, expect.arrayContaining([expect.objectContaining({ terminalID: 'pty_live', status: 'connected', session })])))
  })

  it('keeps sibling instances mounted while tabs are switched or hidden', () => {
    const { rerender } = render(<TerminalWorkspace session={session} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} />)
    fireEvent.click(screen.getByLabelText('Nova instância de terminal'))
    expect(screen.getAllByTestId('terminal-instance')).toHaveLength(2)
    expect(screen.getByRole('tab', { name: /Terminal 2/ }).getAttribute('aria-selected')).toBe('true')

    fireEvent.click(screen.getByRole('tab', { name: 'Terminal' }))
    expect(screen.getAllByTestId('terminal-instance')).toHaveLength(2)

    rerender(<TerminalWorkspace session={session} height={300} visible={false} onHeight={() => undefined} onError={() => undefined} />)
    expect(screen.getAllByTestId('terminal-instance')).toHaveLength(2)
  })

  it('clears a single expired shell and starts a fresh tab without its old history', () => {
    saveTerminalWorkspace(session.project_path, { activeID: 1, nextID: 2, tabs: [{ id: 1, label: 'Terminal 1', terminalID: 'pty_old', cwd: '.', history: 'old shell', viewportY: 2 }] })
    render(<TerminalWorkspace session={session} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} />)
    fireEvent.click(screen.getByText('Expire'))
    expect(screen.getByTestId('terminal-instance').getAttribute('data-reconnect')).toBe('1')
    expect(loadTerminalWorkspace(session.project_path).tabs[0]).toMatchObject({ terminalID: '', history: '', viewportY: 0 })
  })

  it('keeps increasing numbers until the last terminal closes, then restarts on reopening', () => {
    const props = { session, height: 300, onHeight: () => undefined, onError: () => undefined }
    const view = render(<TerminalWorkspace {...props} visible />)
    fireEvent.click(screen.getByLabelText('Nova instância de terminal'))
    fireEvent.click(screen.getByLabelText('Fechar Terminal'))
    fireEvent.click(screen.getByLabelText('Nova instância de terminal'))
    expect(screen.getByRole('tab', { name: /Terminal 3/ })).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Fechar Terminal 2'))
    fireEvent.click(screen.getByLabelText('Fechar Terminal 3'))
    expect(screen.queryAllByTestId('terminal-instance')).toHaveLength(0)
    expect(loadTerminalWorkspace(session.project_path).tabs).toEqual([])
    view.rerender(<TerminalWorkspace {...props} visible={false}/>)
    view.rerender(<TerminalWorkspace {...props} visible/>)
    expect(screen.getByLabelText('Fechar Terminal')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Nova instância de terminal'))
    expect(screen.getByLabelText('Fechar Terminal 2')).toBeTruthy()
  })

  it('renames a terminal tab by double click without a dedicated edit icon', () => {
    render(<TerminalWorkspace session={session} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} />)
    const terminal = screen.getByTestId('terminal-instance')
    const tab = screen.getByRole('tab', { name: 'Terminal' })
    expect(screen.queryByRole('button', { name: 'Renomear Terminal' })).toBeNull()

    fireEvent.doubleClick(tab)
    const input = screen.getByLabelText('Renomear Terminal')
    fireEvent.change(input, { target: { value: 'Servidor API' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByRole('tab', { name: /Servidor API/ })).toBeTruthy()
    expect(screen.getByTestId('terminal-instance')).toBe(terminal)
  })

  it('reattaches live terminals when the same project receives a new session id', () => {
    const { rerender } = render(<TerminalWorkspace session={session} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} />)
    const terminal = screen.getByTestId('terminal-instance')
    rerender(<TerminalWorkspace session={{ ...session, id: 'ses_refreshed' }} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} />)
    expect(screen.getByTestId('terminal-instance')).toBe(terminal)
    expect(terminal.getAttribute('data-session')).toBe('ses_refreshed')
    expect(terminal.getAttribute('data-reconnect')).toBe('1')
  })

  it('creates a new host-only terminal for an Editor execution', () => {
    render(<TerminalWorkspace session={session} height={300} visible={true} runRequest={{ id: 7, command: 'npm test', cwd: 'services/frontend', label: 'npm test', target: 'host', openNew: true }} onHeight={() => undefined} onError={() => undefined} />)
    expect(screen.getAllByTestId('terminal-instance')).toHaveLength(2)
    const host = screen.getAllByTestId('terminal-instance')[1]
    expect(host.getAttribute('data-command')).toBe("cd -- '/tmp/project/services/frontend' && npm test")
    expect(screen.getByRole('tab', { name: /npm test/ }).getAttribute('aria-selected')).toBe('true')
  })

  it('creates only one execution tab when React replays mount effects', () => {
    render(<StrictMode><TerminalWorkspace session={session} height={300} visible runRequest={{ id: 19, command: 'npm test', cwd: 'services/frontend', openNew: true }} onHeight={() => undefined} onError={() => undefined}/></StrictMode>)
    expect(screen.getAllByTestId('terminal-instance')).toHaveLength(2)
    expect(screen.getAllByTestId('terminal-instance')[1].getAttribute('data-command')).toBe("cd -- '/tmp/project/services/frontend' && npm test")
  })

  it('anchors reused runs without rewriting the PTY startup directory', async () => {
    const base = { session, height: 300, visible: true, onHeight: () => undefined, onError: () => undefined }
    const view = render(<TerminalWorkspace {...base}/> )
    view.rerender(<TerminalWorkspace {...base} runRequest={{ id: 20, command: 'npm test', cwd: 'services/frontend' }}/>)
    await waitFor(() => expect(screen.getByTestId('terminal-instance').getAttribute('data-command')).toBe("cd -- '/tmp/project/services/frontend' && npm test"))
    expect(screen.getByTestId('terminal-instance').getAttribute('data-cwd')).toBe('.')
    view.rerender(<TerminalWorkspace {...base} runRequest={{ id: 21, command: 'make check', cwd: '.' }}/>)
    await waitFor(() => expect(screen.getByTestId('terminal-instance').getAttribute('data-command')).toBe("cd -- '/tmp/project' && make check"))
    expect(screen.getAllByTestId('terminal-instance')).toHaveLength(1)
  })

  it('keeps terminal identity, status and controls on one top line', () => {
    const { container } = render(<TerminalWorkspace session={session} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} />)
    const tabbar = container.querySelector('.terminal-tabbar')
    const terminalTab = screen.getByRole('tab', { name: 'Terminal' })
    expect(tabbar?.contains(terminalTab)).toBe(true)
    expect(terminalTab.querySelector('[data-tab-icon] .terminal-status-connecting')).not.toBeNull()
    expect(terminalTab.querySelector('[data-tab-badge]')).toBeNull()
    expect(terminalTab.getAttribute('title')).toContain('Terminal')
    expect(screen.queryByRole('button', { name: 'Renomear Terminal' })).toBeNull()
    expect(tabbar?.contains(screen.getByLabelText('Fechar Terminal'))).toBe(true)
    expect(tabbar?.contains(screen.getByLabelText('Mais ações do terminal'))).toBe(true)
    expect(screen.queryByRole('menu', { name: 'Ações adicionais do terminal' })).toBeNull()

    fireEvent.click(screen.getByLabelText('Mais ações do terminal'))
    expect(screen.getByRole('menu', { name: 'Ações adicionais do terminal' })).toBeTruthy()
    fireEvent.click(screen.getByRole('menuitem', { name: /Reconectar/ }))
    expect(screen.getByTestId('terminal-instance').getAttribute('data-reconnect')).toBe('1')
  })

  it('exposes vertical, horizontal and detached terminal surfaces', () => {
    const onSplitTerminal = vi.fn()
    const onDetachTerminal = vi.fn()
    render(<TerminalWorkspace session={session} height={300} visible={true} onHeight={() => undefined} onError={() => undefined} onSplitTerminal={onSplitTerminal} onDetachTerminal={onDetachTerminal} />)

    fireEvent.click(screen.getByLabelText('Split terminal'))
    fireEvent.click(screen.getByRole('button', { name: 'Split right' }))
    fireEvent.click(screen.getByLabelText('Split terminal'))
    fireEvent.click(screen.getByRole('button', { name: 'Split below' }))
    fireEvent.click(screen.getByLabelText('Mais ações do terminal'))
    fireEvent.click(screen.getByRole('menuitem', { name: /Abrir em janela/ }))

    expect(onSplitTerminal.mock.calls).toEqual([['vertical'], ['horizontal']])
    expect(onDetachTerminal.mock.calls).toHaveLength(1)
  })
})
