import { setLocalePreference } from '../../../../lib/workspace/localization'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { WorkspaceNavigation } from './WorkspaceNavigation'

describe('grouped workbench navigation', () => {
  it('keeps customized order, groups consecutive tools, and identifies selection', () => {
    const onToggle = vi.fn()
    const { container } = render(<WorkspaceNavigation side="left" tools={['project', 'git', 'tasks', 'database']} pinnedTools={['terminal']} drawer="tasks" terminalOpen={false} pendingCommitCount={2} savedChatCount={0} onToggle={onToggle} onToggleTerminal={vi.fn()}/>)
    expect(Array.from(container.querySelectorAll('[data-workspace-tool]')).map((node) => node.getAttribute('data-workspace-tool'))).toEqual(['project', 'git', 'tasks', 'database'])
    expect(within(screen.getByRole('group', { name: 'Desenvolvimento' })).getByRole('button', { name: 'Git do projeto' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Codex' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Tarefas do projeto' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Git do projeto' }))
    expect(onToggle).toHaveBeenCalledWith('git')
  })

  it('hides legacy Terminal placements and preserves drag placement for other tools', () => {
    const move = vi.fn(), terminal = vi.fn()
    render(<WorkspaceNavigation side="right" tools={['database']} pinnedTools={['terminal']} drawer="" terminalOpen pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={terminal} onMoveTool={move}/>)
    const transfer = { getData: () => 'git', setData: vi.fn() }
    fireEvent.drop(screen.getByRole('button', { name: 'Database connection' }), { dataTransfer: transfer })
    expect(move).toHaveBeenCalledWith('git', 'right', 'database', false)
    fireEvent.drop(screen.getByLabelText('Ferramentas fixadas no canto inferior'), { dataTransfer: transfer })
    expect(move).toHaveBeenCalledWith('git', 'right', undefined, true)
    expect(screen.queryByRole('button', { name: 'Fechar terminal' })).toBeNull()
    expect(terminal).not.toHaveBeenCalled()
  })
})


it('keeps advanced tools reachable without focusing a collapsed disclosure', async () => {
  const toggle = vi.fn()
  render(<WorkspaceNavigation side="left" deskLabelsVisible tools={['project', 'database']} pinnedTools={['terminal']} drawer="" terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={toggle} onToggleTerminal={vi.fn()}/>)
  const editor = screen.getByRole('button', { name: 'Explorador do projeto' })
  expect(screen.queryByRole('button', { name: 'Database connection' })).toBeNull()
  editor.focus()
  fireEvent.keyDown(editor, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(editor)
  fireEvent.click(screen.getByText('Mais ferramentas'))
  fireEvent.click(await screen.findByRole('button', { name: 'Database connection' }))
  expect(toggle).toHaveBeenCalledWith('database')
})


it('keeps saved interleaved tool order without repeating visible category headings', () => {
  const { container } = render(<WorkspaceNavigation side="left" deskLabelsVisible tools={['project', 'tasks', 'knowledge', 'cli-accounts', 'docker']} pinnedTools={[]} drawer="tasks" terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={vi.fn()}/>)
  expect(screen.getByText('Projeto')).toBeTruthy()
  expect(screen.queryByText('Inteligência artificial')).toBeNull()
  expect(Array.from(container.querySelectorAll('[data-workspace-tool]')).map(node => node.getAttribute('data-workspace-tool'))).toEqual(['project', 'tasks', 'knowledge', 'cli-accounts', 'docker'])
})


it('opens the existing settings surface from the named navigation footer', () => {
  setLocalePreference('pt')
  const settings = vi.fn()
  render(<WorkspaceNavigation side="left" deskLabelsVisible tools={['project']} pinnedTools={['terminal']} drawer="" terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={vi.fn()} onSettings={settings}/>)
  fireEvent.click(screen.getByRole('button', { name: 'Configurações' }))
  expect(settings).toHaveBeenCalledTimes(1)
})

it('navigates to the conversation workspace and includes it in arrow-key navigation', () => {
  setLocalePreference('pt')
  const navigate = vi.fn()
  render(<WorkspaceNavigation side="left" deskLabelsVisible tools={['project', 'tasks']} pinnedTools={[]} drawer="tasks" workspaceMode="agent" onWorkspaceMode={navigate} terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={vi.fn()}/>)
  const conversations = screen.getByRole('button', { name: 'Chat assistente' })
  expect(conversations.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('button', { name: 'Tarefas do projeto' }).getAttribute('aria-pressed')).toBe('false')
  fireEvent.click(conversations)
  expect(navigate).toHaveBeenCalledWith('agent')
  conversations.focus(); fireEvent.keyDown(conversations, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Explorador do projeto' }))
})

it('omits an empty secondary rail in the desk while retaining customized right tools', () => {
  const props = { side: 'right' as const, deskLabelsVisible: true, tools: [], pinnedTools: [], drawer: '' as const, terminalOpen: false, pendingCommitCount: 0, savedChatCount: 0, onToggle: vi.fn(), onToggleTerminal: vi.fn() }
  const view = render(<WorkspaceNavigation {...props}/>)
  expect(view.container.querySelector('aside')).toBeNull()
  view.rerender(<WorkspaceNavigation {...props} tools={['database']}/>)
  expect(screen.getByRole('button', { name: 'Database connection' })).toBeTruthy()
})

it('keeps advanced tools in a bounded flyout and restores focus on Escape', () => {
  setLocalePreference('pt')
  render(<WorkspaceNavigation side="left" deskLabelsVisible tools={['project', 'database', 'ui-testing']} pinnedTools={[]} drawer="" terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={vi.fn()}/>)
  const trigger = screen.getByRole('button', { name: 'Mais ferramentas' })
  fireEvent.click(trigger)
  expect(screen.getByRole('dialog', { name: 'Mais ferramentas' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Explorador do projeto' })).toBeTruthy()
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(screen.queryByRole('dialog', { name: 'Mais ferramentas' })).toBeNull()
  expect(document.activeElement).toBe(trigger)
})

it('collapses to icons without changing tool selection or invoking a tool action', () => {
  localStorage.removeItem('whx.navigation.collapsed')
  const toggle = vi.fn()
  const view = render(<WorkspaceNavigation side="left" deskLabelsVisible tools={['git', 'cli-accounts']} pinnedTools={[]} drawer="git" terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={toggle} onToggleTerminal={vi.fn()}/>)
  const git = screen.getByRole('button', { name: 'Git do projeto' })
  fireEvent.click(screen.getByRole('button', { name: 'Collapse navigation' }))
  expect(localStorage.getItem('whx.navigation.collapsed')).toBe('true')
  expect(view.container.querySelector('[data-navigation-collapsed=true]')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Git do projeto' })).toBe(git)
  expect(git.getAttribute('aria-pressed')).toBe('true')
  expect(toggle).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Expand navigation' }))
  expect(localStorage.getItem('whx.navigation.collapsed')).toBe('false')
  expect(screen.getByRole('button', { name: 'Git do projeto' })).toBe(git)
  localStorage.removeItem('whx.navigation.collapsed')
})
