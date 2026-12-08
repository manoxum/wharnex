import { overview, session, openTab } from '../review/testing/fixtures'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { api } from '../../../lib/transport/http/api'
import { GitDrawer } from '../review/GitDrawer'

  it('loads selected and all-branch commit timelines', async () => {
    vi.mocked(api.gitOverview).mockResolvedValue(overview())
    vi.mocked(api.gitHead).mockResolvedValue({ current_branch: 'main', detached: false, commit_sha: 'a1' })
    vi.mocked(api.gitHistoryPage).mockResolvedValue({ commits: [{ sha: 'f1', short_sha: 'f1', subject: 'feat: feature timeline', author_name: 'Dev', author_email: 'dev@x', committed_at: '2026-09-11T10:00:00Z', parents: ['a2'], wharnex: false, merge: false, pushed: false }], next_offset: 1, has_more: false })
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Histórico')

    fireEvent.click(screen.getByRole('button', { name: 'Filtrar histórico por branch' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'feature' }))
    await waitFor(() => expect(api.gitHistoryPage).toHaveBeenCalledWith('ses_1', ['feature'], false, 0, 50, ''))
    expect(await screen.findByText('feat: feature timeline')).toBeTruthy()

    fireEvent.click(screen.getByRole('radio', { name: 'Todas as branches' }))
    await waitFor(() => expect(api.gitHistoryPage).toHaveBeenCalledWith('ses_1', [], true, 0, 50, ''))
  })

it('keeps the latest branch filter authoritative when an earlier response arrives late', async () => {
  vi.mocked(api.gitOverview).mockResolvedValue(overview())
  vi.mocked(api.gitHead).mockResolvedValue({ current_branch: 'main', detached: false, commit_sha: 'a1' })
  let finishSelected!: (value: Awaited<ReturnType<typeof api.gitHistoryPage>>) => void
  const current = overview().commits[0]
  vi.mocked(api.gitHistoryPage).mockImplementation(async (_id, refs = [], all = false) => {
    if (refs.includes('feature')) return new Promise(resolve => { finishSelected = resolve })
    return { commits: [{ ...current, subject: all ? 'all branch result' : 'current result' }], next_offset: 1, has_more: false }
  })
  render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
  await screen.findByText('Alterações locais')
  openTab('Histórico')
  await screen.findByText('current result')
  fireEvent.click(screen.getByRole('button', { name: 'Filtrar histórico por branch' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'feature' }))
  await waitFor(() => expect(finishSelected).toBeTypeOf('function'))
  fireEvent.click(screen.getByRole('radio', { name: 'Todas as branches' }))
  await screen.findByText('all branch result')
  await act(async () => { finishSelected({ commits: [{ ...current, subject: 'stale branch result' }], next_offset: 1, has_more: false }) })
  expect(screen.getByText('all branch result')).toBeTruthy()
  expect(screen.queryByText('stale branch result')).toBeNull()
})
