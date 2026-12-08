import { useEffect, useState } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Session } from '../../../../types'
import { setLocalePreference } from '../../../../lib/workspace/localization'
import { OperationalWorkbench } from './OperationalWorkbench'
import { WorkspaceNavigation } from '../navigation/WorkspaceNavigation'

vi.mock('../../../execution/history/ExecutionErrorsDrawer', () => ({ ExecutionErrorsDrawer: ({ onSummary }: { onSummary: (count: number) => void }) => {
  useEffect(() => onSummary(11), [onSummary]); return <div>Project diagnostics</div>
} }))
vi.mock('./OperationalOutput', () => ({ OperationalOutput: () => <div>Durable run output</div> }))
beforeEach(() => { localStorage.clear(); setLocalePreference('pt') })
const session = { id: 'operational', project_path: '/work', state: 'ready' } as Session

it('switches the compact bottom tools without remounting or clearing a terminal draft', async () => {
  const mount = vi.fn(), cleanup = vi.fn()
  function Terminal({ active }: { active: boolean }) {
    useEffect(() => { mount(); return cleanup }, [])
    return <input aria-label="Terminal draft" data-active={String(active)} defaultValue="unsent command"/>
  }
  function Shell() {
    const [visible, setVisible] = useState(false)
    return <>
      <WorkspaceNavigation side="left" tools={['problems', 'output']} pinnedTools={['terminal']} drawer="" terminalOpen={visible} pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={() => setVisible(false)}/>
      <OperationalWorkbench session={session} chats={[]} activeChatId="" events={[]} visible={visible} height={275} onHeight={vi.fn()} onOpen={() => setVisible(true)} onClose={() => setVisible(false)} terminal={active => <Terminal active={active}/>}/>
    </>
  }
  render(<Shell/>)
  const terminal = screen.getByLabelText('Terminal draft')
  expect(document.querySelector('.workbench-operational-panel')?.getAttribute('style')).toContain('30px')
  fireEvent.click(screen.getByRole('tab', { name: 'Terminal' }))
  expect(terminal.getAttribute('data-active')).toBe('true')
  fireEvent.change(terminal, { target: { value: 'keep this draft' } })
  fireEvent.click(screen.getByRole('tab', { name: 'Problemas' }))
  expect(await screen.findByText('Project diagnostics')).toBeTruthy()
  expect((await screen.findByRole('tab', { name: 'Problemas 11' })).getAttribute('aria-selected')).toBe('true')
  expect(terminal.getAttribute('data-active')).toBe('false')
  expect(screen.queryByRole('button', { name: 'Saída de execução' })).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Saída de execução' }))
  expect(await screen.findByText('Durable run output')).toBeTruthy()
  expect(screen.getByRole('tab', { name: 'Saída de execução' }).getAttribute('aria-selected')).toBe('true')
  fireEvent.click(screen.getByRole('tab', { name: 'Terminal' }))
  expect(screen.getByLabelText('Terminal draft')).toBe(terminal)
  expect(terminal).toHaveProperty('value', 'keep this draft')
  fireEvent.click(screen.getByRole('tab', { name: 'Terminal' }))
  expect(terminal.getAttribute('data-active')).toBe('false')
  fireEvent.click(screen.getByRole('button', { name: 'Expandir ferramentas operacionais' }))
  expect(terminal.getAttribute('data-active')).toBe('true')
  expect(mount).toHaveBeenCalledTimes(1)
  expect(cleanup).not.toHaveBeenCalled()
  expect(screen.getByRole('separator', { name: 'Ajustar altura do painel inferior' })).toBeTruthy()
  for (const name of ['Problemas 11', 'Saída de execução']) {
    fireEvent.click(screen.getByRole('tab', { name }))
    fireEvent.click(screen.getByRole('tab', { name }))
    expect(document.querySelector('.workbench-operational-panel')?.getAttribute('style')).toContain('30px')
    fireEvent.click(screen.getByRole('tab', { name }))
    expect(document.querySelector('.workbench-operational-panel')?.getAttribute('style')).not.toContain('height: 30px')
  }
})


it('collapses the terminal panel when its project closes the last instance', () => {
  const close = vi.fn()
  render(<OperationalWorkbench session={session} chats={[]} activeChatId="" events={[]} visible height={275} onHeight={vi.fn()} onOpen={vi.fn()} onClose={close} terminal={() => null}/>)
  act(() => { window.dispatchEvent(new CustomEvent('wharnex:terminal-workspace-empty', { detail: '/other' })) })
  expect(close).not.toHaveBeenCalled()
  act(() => { window.dispatchEvent(new CustomEvent('wharnex:terminal-workspace-empty', { detail: session.project_path })) })
  expect(close).toHaveBeenCalledOnce()
})
