import { overview, overviewWith, openBadge } from './scenario'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { ProjectGitBadge } from '../ProjectGitBadge'
beforeEach(() => { vi.clearAllMocks(); vi.mocked(api.gitOverview).mockResolvedValue(overview()); vi.mocked(api.gitHead).mockResolvedValue({current_branch:'main',detached:false,commit_sha:'a1'}) })
  it('shows every repository and chooses operation targets in the execution modal', async () => {
    const repositories = [
      { path: '', label: 'superproject', depth: 0, root: true, initialized: true, available: true, current_branch: 'main', detached: false, commit_sha: 'a1' },
      { path: 'packages/api', label: 'packages/api', depth: 1, root: false, initialized: true, available: true, current_branch: 'develop', detached: false, commit_sha: 'b1' },
    ]
    vi.mocked(api.gitOverview).mockImplementation(async (_id, repository = '') => repository === 'packages/api'
      ? overviewWith({ repository, repositories, current_branch: 'develop', branches: [{ name: 'develop', current: true, commit_sha: 'b1', upstream: 'origin/develop', ahead: 2, behind: 1, has_upstream: true, gone: false }] })
      : overviewWith({ repository, repositories }))
    vi.mocked(api.gitFetch).mockResolvedValue({ outcome: 'fetched', remote: 'origin' })

    render(<ProjectGitBadge sessionID="ses_1" busy={false}/>)
    await openBadge()
    fireEvent.click(screen.getByRole('tab', { name: 'Repositories' }))
    expect(screen.queryByLabelText('Repositório')).toBeNull()
    expect(screen.getByText('Superprojeto')).toBeTruthy()
    expect(screen.getByText('packages/api')).toBeTruthy()
    expect(screen.getByText('origin/develop')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Fetch' }))
    const rootTarget = await screen.findByRole('checkbox', { name: 'Executar em Superprojeto' })
    fireEvent.click(rootTarget)
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    await waitFor(() => expect(api.gitFetch).toHaveBeenCalledWith('ses_1', 'origin', 'packages/api'))
    expect(api.gitFetch).not.toHaveBeenCalledWith('ses_1', 'origin', '')
  })

