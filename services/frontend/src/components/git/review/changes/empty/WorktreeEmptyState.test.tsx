import { overview, session, openChangesTab } from '../../testing/fixtures'
import { registerGitScenario } from '../../testing/registerGitScenario'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { api } from '../../../../../lib/transport/http/api'
import { GitDrawer } from '../../GitDrawer'

registerGitScenario()
const cleanOverview = (ahead = 0) => overview({
  working: { clean: true, stageable_count: 0, files: [] },
  branches: overview().branches.map(branch => branch.current ? { ...branch, ahead } : branch),
})

it('shows one accurate clean state without an empty diff pane or redundant repository inventory', async () => {
  vi.mocked(api.gitOverview).mockResolvedValue(cleanOverview())
  render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
  expect(await screen.findByRole('heading', { name: 'Sem alterações por commitar' })).toBeTruthy()
  expect(screen.getByText('Último commit')).toBeTruthy()
  expect(screen.getByText('feat: applied by whx')).toBeTruthy()
  expect(screen.queryByRole('separator')).toBeNull()
  expect(screen.queryByText('Pré-visualização do diff')).toBeNull()
  expect(screen.queryByText('Worktrees limpos')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Repositórios do projeto' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: 'Mensagem do commit' })).toBeNull()
  expect(within(screen.getByRole('tablist', { name: 'Tipos de alterações locais' })).queryByText('0')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Ver histórico' }))
  await waitFor(() => expect(api.gitHistoryPage).toHaveBeenCalled())
  expect(api.gitPush).not.toHaveBeenCalled()
})

it('keeps unpublished commits accessible when local files are clean and restores the split after editing', async () => {
  vi.mocked(api.gitOverview).mockResolvedValue(cleanOverview(2))
  render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
  fireEvent.click(await screen.findByRole('button', { name: 'Rever commits pendentes' }))
  await waitFor(() => expect(api.gitUnpushed).toHaveBeenCalled())
  expect(screen.getByRole('tab', { name: /Commits pendentes/ }).getAttribute('aria-selected')).toBe('true')
  expect(api.gitPush).not.toHaveBeenCalled()
  openChangesTab('Alterações pendentes')
  vi.mocked(api.gitOverview).mockResolvedValue(overview())
  fireEvent.click(screen.getByRole('button', { name: 'Atualizar estado do Git' }))
  expect(await screen.findByText('Alterações locais')).toBeTruthy()
  expect(screen.getByRole('separator')).toBeTruthy()
  expect(screen.getByText('Pré-visualização do diff')).toBeTruthy()
})

it('never describes an inaccessible submodule as a clean project', async () => {
  const state = cleanOverview()
  state.repositories = [{ path: '', label: 'root', root: true, depth: 0, available: true, initialized: true, detached: false }, { path: 'module', label: 'module', root: false, depth: 1, available: false, initialized: false, detached: false }]
  vi.mocked(api.gitOverview).mockResolvedValue(state)
  render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
  expect(await screen.findByRole('heading', { name: 'Estado do projeto incompleto' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Sem alterações por commitar' })).toBeNull()
})
