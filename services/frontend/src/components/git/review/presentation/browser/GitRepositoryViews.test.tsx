import { overview } from '../../testing/fixtures'
import { registerGitScenario } from '../../testing/registerGitScenario'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { api } from '../../../../../lib/transport/http/api'
import { GitRepositoryViews } from './GitRepositoryViews'
import type { GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'
registerGitScenario()
const entries: GitRepositoryOverviewEntry[] = ['', 'services/core'].map(path => ({ repository: { path, label: path || 'root', depth: path ? 1 : 0, root: !path, initialized: true, available: true, detached: false }, overview: overview({ repository: path }) }))

it('loads only the inspected repository and changes read scope without executing a Git operation', async () => {
  render(<GitRepositoryViews entries={entries} sessionId="ses_1" view="history"/>)
  await waitFor(() => expect(api.gitHistoryPage).toHaveBeenCalledWith('ses_1', [], false, 0, 50, ''))
  expect(api.gitHistoryPage).toHaveBeenCalledTimes(1)
  fireEvent.change(screen.getByRole('combobox', { name: 'Consultar repositório' }), { target: { value: 'services/core' } })
  await waitFor(() => expect(api.gitHistoryPage).toHaveBeenLastCalledWith('ses_1', [], false, 0, 50, 'services/core'))
  expect(screen.getAllByText('feat: applied by whx')).toHaveLength(1)
  expect(api.gitPush).not.toHaveBeenCalled()
  expect(api.gitSwitch).not.toHaveBeenCalled()
})

it('keeps contributor dashboards scoped to one selected repository', async () => {
  render(<GitRepositoryViews entries={entries} sessionId="ses_1" view="contributors"/>)
  await screen.findByText('Ana Costa')
  expect(api.gitContributors).toHaveBeenCalledTimes(1)
  fireEvent.change(screen.getByRole('combobox', { name: 'Consultar repositório' }), { target: { value: 'services/core' } })
  await waitFor(() => expect(api.gitContributors).toHaveBeenLastCalledWith('ses_1', 'services/core'))
  expect(await screen.findAllByRole('heading', { name: 'Contribuidores' })).toHaveLength(1)
})
