import { overview, session } from '../testing/fixtures'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { GitDrawer } from '../GitDrawer'

  it('opens inline worktree diffs beside the inventory and keeps the clicked file selected', async () => {
    vi.mocked(api.gitOverview).mockResolvedValue(overview({
      commit_mode: 'auto', pending: [],
      working: { clean: false, stageable_count: 2, files: [
        { path: 'app.go', kind: 'change', status: 'modified', additions: 4, deletions: 1 },
        { path: 'new.ts', kind: 'change', status: 'added', additions: 8, deletions: 0 },
      ] },
    }))
    vi.mocked(api.gitFileDiff).mockImplementation(async (_id, path) => ({ path, diff: `diff --git a/${path} b/${path}\n+changed` }))
    vi.mocked(api.gitHead).mockResolvedValue({ current_branch: 'main', detached: false, commit_sha: 'a1' })
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    expect(await screen.findByText('Alterações locais')).toBeTruthy()
    const input = screen.getByPlaceholderText('ex.: fix(ui): ajustar painel Git')
    expect(input.closest('[data-git-commit-outlet]')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir diff de app.go' }))
    await waitFor(() => expect(api.gitFileDiff).toHaveBeenCalledWith('ses_1', 'app.go', ''))

    const dialog = await screen.findByRole('dialog', { name: 'Diff de app.go' })
    expect(within(dialog).getByText('app.go')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Abrir diff de app.go' }).getAttribute('aria-current')).toBe('true')
    expect(screen.getByRole('button', { name: 'Abrir diff de new.ts' })).toBeTruthy()
    expect(screen.getByTestId('change-diff-editor').textContent).toContain('app.go')

    fireEvent.click(screen.getByRole('button', { name: 'Abrir diff de new.ts' }))
    await waitFor(() => expect(api.gitFileDiff).toHaveBeenCalledWith('ses_1', 'new.ts', ''))
    await waitFor(() => expect(screen.getByTestId('change-diff-editor').textContent).toContain('new.ts'))
  })
