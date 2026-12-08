import { render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { overview } from '../../testing/fixtures'
import type { GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'
import { GitReviewLayout } from './GitReviewLayout'

const entries = (clean: boolean): GitRepositoryOverviewEntry[] => [{
  repository: { path: '', label: 'root', root: true, initialized: true, available: true, depth: 0, detached: false },
  overview: overview(clean ? { working: { clean: true, files: [], stageable_count: 0 } } : {}),
}]

it('uses one full canvas while clean, preserves children, and restores the split when files appear', () => {
  const props = { active: 'changes' as const, changesTab: 'working' as const, overview: overview(), onChange: vi.fn(), notices: null }
  const view = render(<GitReviewLayout {...props} entries={entries(true)}><input aria-label="Draft" defaultValue="keep"/></GitReviewLayout>)
  const draft = screen.getByRole('textbox', { name: 'Draft' })
  expect(screen.queryByRole('separator')).toBeNull()
  expect(screen.queryByText('Pré-visualização do diff')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Repositórios do projeto' })).toBeNull()
  view.rerender(<GitReviewLayout {...props} entries={entries(false)}><input aria-label="Draft" defaultValue="keep"/></GitReviewLayout>)
  expect(screen.getByRole('textbox', { name: 'Draft' })).toBe(draft)
  expect(screen.getByRole('separator')).toBeTruthy()
  expect(screen.getByText('Pré-visualização do diff')).toBeTruthy()
  view.rerender(<GitReviewLayout {...props} entries={entries(true)}><input aria-label="Draft" defaultValue="keep"/></GitReviewLayout>)
  expect(screen.getByRole('textbox', { name: 'Draft' })).toBe(draft)
  expect(screen.queryByRole('separator')).toBeNull()
})

it('places the multi-repository summary above the split instead of inside the file pane', () => {
  const repositories = entries(false)
  repositories.push({ ...repositories[0], repository: { ...repositories[0].repository, path: 'module', label: 'module', root: false } })
  const view = render(<GitReviewLayout entries={repositories} active="changes" changesTab="working" overview={overview()} onChange={vi.fn()} notices={null}><p>Files</p></GitReviewLayout>)
  expect(screen.getByRole('button', { name: 'Repositórios do projeto' })).toBeTruthy()
  expect(within(view.container.querySelector('[data-git-studio]') as HTMLElement).queryByRole('button', { name: 'Repositórios do projeto' })).toBeNull()
})
