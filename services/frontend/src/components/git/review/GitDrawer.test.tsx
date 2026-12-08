import { overview, session, openTab, openChangesTab, confirmGitReview } from './testing/fixtures'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/transport/http/api'
import { registerGitScenario } from './testing/registerGitScenario'
import { GitDrawer } from './GitDrawer'
describe('GitDrawer', () => {
  registerGitScenario()

  it('separates worktree files from unpublished commits while keeping Wharnex records available in settings', async () => {
    const unpublished = { ...overview().commits[0], subject: 'feat: unpublished local commit' }
    vi.mocked(api.gitUnpushed).mockResolvedValue({ branch: 'main', upstream: 'origin/main', remote: 'origin', remote_branch: 'main', has_upstream: true, commits: [unpublished] })

    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    expect(await screen.findByText('Alterações locais')).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Alterações pendentes/ }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('app.go')).toBeTruthy()
    expect(screen.queryByText('feat: unpublished local commit')).toBeNull()
    expect(screen.queryByText('feat: one')).toBeNull()
    expect(screen.queryByText('Commits por publicar')).toBeNull()

    openChangesTab('Commits pendentes')
    expect(await screen.findByText('feat: unpublished local commit')).toBeTruthy()
    expect(screen.queryByText('Alterações locais')).toBeNull()
    expect(screen.queryByText('app.go')).toBeNull()
    expect(screen.queryByText('feat: one')).toBeNull()
    expect(screen.getByText('Commits por publicar')).toBeTruthy()

    openTab('Histórico')
    expect(await screen.findByText('feat: applied by whx')).toBeTruthy()
    const graph = document.querySelector('.git-commit-graph')
    const tail = document.querySelector('.git-history-tail')
    expect(graph).toBeTruthy()
    expect(graph?.querySelector('.git-commit-graph-lines')).toBeTruthy()
    expect(graph?.querySelector('.git-graph-node')).toBeTruthy()
    expect(tail?.querySelector('.git-commit-meta')?.textContent).toContain('a1')
    expect(tail?.querySelector('.git-line-stats')).toBeTruthy()
    expect(screen.getByText('WHX')).toBeTruthy()

    openTab('Branches')
    expect(screen.getAllByText('main').length).toBeGreaterThan(0)
    expect(screen.getAllByText('feature').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('tab', { name: 'Merge local' }))
    const mergeSelect = screen.getByRole('combobox', { name: 'Branch a fazer merge' })
    expect(await within(mergeSelect).findByRole('option', { name: /origin\/main/ })).toBeTruthy()

    openTab('Definições')
    expect(screen.getByRole('group', { name: 'Modo de commit' })).toBeTruthy()
    expect(screen.getByText('https://github.com/org/repo.git')).toBeTruthy()
    expect(screen.getByText('Registos Wharnex por commitar')).toBeTruthy()
    expect(screen.getByText('feat: one')).toBeTruthy()
  })


  it('manually commits selected worktree files even when auto-commit is enabled', async () => {
    vi.mocked(api.gitOverview).mockResolvedValue(overview({ commit_mode: 'auto', pending: [] }))
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')

    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar app.go' }))
    fireEvent.change(screen.getByPlaceholderText('ex.: fix(ui): ajustar painel Git'), { target: { value: 'fix(ui): ajustar painel Git' } })
    fireEvent.click(screen.getByRole('button', { name: /Commitar \(1\)/ }))
    await confirmGitReview()

    await waitFor(() => expect(api.commitGitWorktree).toHaveBeenCalledWith('ses_1', 'fix(ui): ajustar painel Git', ['app.go'], ''))
  })

  it('shows unpublished commits with details and publishes only the selected oldest prefix', async () => {
    const oldest = { sha: '1111111111111111111111111111111111111111', short_sha: '1111111', subject: 'feat: oldest unpublished', body: 'Old body', author_name: 'Dev', author_email: 'dev@x', committed_at: '2026-09-10T10:00:00Z', parents: ['0000000000000000000000000000000000000000'], request_id: 'req_1', plan_id: 'plan_1', wharnex: true, merge: false, pushed: false }
    const newest = { sha: '2222222222222222222222222222222222222222', short_sha: '2222222', subject: 'fix: newest unpublished', author_name: 'Dev', author_email: 'dev@x', committed_at: '2026-09-11T10:00:00Z', parents: [oldest.sha], request_id: 'req_2', plan_id: 'plan_2', wharnex: true, merge: false, pushed: false }
    vi.mocked(api.gitOverview).mockResolvedValue(overview({ branches: overview().branches.map((branch) => branch.name === 'main' ? { ...branch, ahead: 2, commit_sha: newest.sha } : branch) }))
    vi.mocked(api.gitUnpushed).mockResolvedValue({ branch: 'main', upstream: 'origin/main', remote: 'origin', remote_branch: 'main', has_upstream: true, commits: [newest, oldest] })
    vi.mocked(api.gitUnpushedCommit).mockResolvedValue({ commit: newest, diff: 'diff --git a/new.ts b/new.ts\n+fixed' })

    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openChangesTab('Commits pendentes')
    expect(await screen.findByText('fix: newest unpublished')).toBeTruthy()
    expect(screen.getByText('feat: oldest unpublished')).toBeTruthy()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar feat: oldest unpublished' }))
    fireEvent.click(screen.getByRole('button', { name: /Push selecionado \(1\)/ }))
    await confirmGitReview()
    await waitFor(() => expect(api.gitPushSelected).toHaveBeenCalledWith('ses_1', [oldest.sha], ''))

    fireEvent.click(screen.getByRole('button', { name: 'Abrir diff do commit 2222222' }))
    await waitFor(() => expect(api.gitUnpushedCommit).toHaveBeenCalledWith('ses_1', newest.sha, ''))
    expect(await screen.findByRole('dialog', { name: 'Commit 2222222' })).toBeTruthy()
    expect(screen.getByText(/Request/)).toBeTruthy()
    expect(screen.getByTestId('change-diff-editor').textContent).toContain('new.ts')
  })




  it('shows contributor ranking and weekly Git activity like repository insights', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Contribuidores')

    expect(await screen.findByText('Ranking')).toBeTruthy()
    await waitFor(() => expect(api.gitContributors).toHaveBeenCalledWith('ses_1', ''))
    expect(screen.getByText('Ana Costa')).toBeTruthy()
    expect(screen.getByText('Bruno Lima')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Commits por semana em 2 semanas' })).toBeTruthy()
    expect(screen.getByRole('img', { name: /Calendário de contribuições de/ })).toBeTruthy()
    const ranking = document.querySelector('.git-contributor-ranking')
    expect(ranking?.textContent).toContain('Ana Costa')
    expect(ranking?.textContent).toContain('32')
    expect(document.querySelectorAll('.git-contribution-day').length).toBe(371)
    expect(document.querySelectorAll('.git-contribution-area-chart').length).toBe(3) // the overall chart plus one per contributor
  })

  it('presents branch history commit details with a dedicated visual hierarchy', async () => {
    const commit = { ...overview().commits[0], body: 'Improve the branch history diff review.', request_id: 'req_history_1', plan_id: 'plan_history_1', additions: 12, deletions: 3, files_changed: 2 }
    vi.mocked(api.gitHistoryPage).mockResolvedValue({ commits: [commit], next_offset: 1, has_more: false })
    vi.mocked(api.gitHistoryCommit).mockResolvedValue({ commit, diff: 'diff --git a/app.go b/app.go\n--- a/app.go\n+++ b/app.go\n@@ -1 +1 @@\n-old\n+new' })

    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Histórico')
    fireEvent.click(await screen.findByRole('button', { name: /feat: applied by whx/ }))

    const dialog = await screen.findByRole('dialog', { name: 'Commit a1' })
    expect(dialog.classList.contains('git-history-commit-modal')).toBe(true)
    expect(dialog.querySelector('.git-history-commit-header')?.textContent).toContain('Dev')
    expect(dialog.querySelector('.git-history-commit-eyebrow')?.textContent).toContain('a1')
    expect(dialog.querySelector('.git-history-commit-stats')?.textContent).toContain('+12adições')
    expect(dialog.querySelector('.git-history-commit-stats')?.textContent).toContain('−3remoções')
    expect(dialog.querySelector('.git-history-commit-actions')?.textContent).toContain('2ficheiro(s)')
    expect(dialog.querySelector('.git-history-commit-disclosure')?.textContent).toContain('req_history_1')
    expect(dialog.querySelector('.git-history-commit-disclosure')?.textContent).toContain('plan_history_1')
    expect(screen.getByTestId('change-diff-editor').textContent).toContain('app.go')
  })

  it('shows visible processing and a terminal modal for commit and fetch actions', async () => {
    let finishCommit: ((value: { outcomes: Array<{ pending_id: string; subject: string; commit_sha: string }> }) => void) | undefined
    vi.mocked(api.commitGitPending).mockImplementationOnce(() => new Promise((resolve) => { finishCommit = resolve }))
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Definições')
    fireEvent.click(await screen.findByRole('button', { name: /Commitar todos/ }))

    // Every mutation is reviewed first; the processing surface appears once the operator confirms.
    const commitDialog = await screen.findByRole('dialog', { name: 'A criar commits' })
    fireEvent.click(await within(commitDialog).findByRole('button', { name: /Confirmar e continuar/ }))
    await waitFor(() => expect(commitDialog.textContent).toContain('A executar operação Git'))
    expect(commitDialog.getAttribute('data-phase')).toBe('running')
    expect(commitDialog.querySelector('.animate-spin')).toBeTruthy()

    finishCommit?.({ outcomes: [{ pending_id: 'p1', subject: 'feat: one', commit_sha: 'abc' }] })
    await waitFor(() => expect(commitDialog.textContent).toContain('Operação concluída'))
    expect(commitDialog.textContent).toContain('1 commit(s) criado(s)')
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))

    openTab('Branches')
    fireEvent.click(screen.getByRole('button', { name: /Fetch/ }))
    const fetchDialog = await screen.findByRole('dialog', { name: 'A procurar alterações na origem' })
    await waitFor(() => expect(fetchDialog.textContent).toContain('Fetch de origin concluído'))
    expect(api.gitFetch).toHaveBeenCalledWith('ses_1', 'origin', '')
  })

  it('renders remote Git failures as high-contrast operational errors', async () => {
    vi.mocked(api.gitFetch).mockRejectedValueOnce(new Error('fetch origin: /usr/bin/gh: not found'))
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')

    fireEvent.click(screen.getByRole('button', { name: /Fetch/ }))
    const alert = await screen.findByRole('alert')
    expect(alert.classList.contains('error-card')).toBe(true)
    expect(alert.textContent).toContain('/usr/bin/gh: not found')
  })

  it('toggles the commit mode from settings', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Definições')
    fireEvent.click(screen.getByRole('button', { name: /Auto-commit/ }))
    await waitFor(() => expect(api.setGitCommitMode).toHaveBeenCalledWith('ses_1', 'auto'))
  })

  it('commits every pending record, or only the selected ones', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Definições')
    // Each commit goes through the review dialog first; confirming it runs the commit.
    const confirmReview = confirmGitReview
    fireEvent.click(await screen.findByRole('button', { name: /Commitar todos/ }))
    await confirmReview()
    await waitFor(() => expect(api.commitGitPending).toHaveBeenCalledWith('ses_1', []))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Fechar' })).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))

    fireEvent.click(screen.getAllByRole('checkbox')[1])
    fireEvent.click(screen.getByRole('button', { name: /Selecionados \(1\)/ }))
    await confirmReview()
    await waitFor(() => expect(api.commitGitPending).toHaveBeenCalledWith('ses_1', ['p2']))
  })

  it('labels discarding as removing only the record', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Definições')
    const discard = (await screen.findAllByRole('button', { name: /Descartar registo/ }))[0]
    expect(discard.getAttribute('title')).toContain('ficheiros ficam intactos')
    fireEvent.click(discard)
    await waitFor(() => expect(api.discardGitPending).toHaveBeenCalledWith('ses_1', ['p1']))
  })

  it('pushes the current branch and reports the outcome', async () => {
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')
    fireEvent.click(screen.getByRole('button', { name: /Push/ }))
    await confirmGitReview()
    await waitFor(() => expect(api.gitPush).toHaveBeenCalledWith('ses_1', 'origin', 'main', false, ''))
    expect((await screen.findByRole('status')).textContent).toContain('Push concluído')
  })

  it('explains that a push conflict published nothing', async () => {
    vi.mocked(api.gitPush).mockResolvedValue({ outcome: 'conflict', remote: 'origin', branch: 'main', conflict_id: 'cf_1' })
    vi.mocked(api.conflictWorkbench).mockResolvedValue({ id: 'cf_1', request_id: 'req_1', files: [] })
    vi.mocked(api.getSession).mockResolvedValue(session)
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Branches')
    fireEvent.click(screen.getByRole('button', { name: /Push/ }))
    await confirmGitReview()
    // A conflict is reported in the operation dialog itself, not as a status notice.
    expect((await screen.findAllByText(/Nada foi publicado/)).length).toBeGreaterThan(0)
  })

  it('lists superproject and submodules together and selects targets per operation', async () => {
    const repositories = [
      { path: '', label: 'superproject', depth: 0, root: true, initialized: true, available: true, current_branch: 'main', detached: false, commit_sha: 'a1' },
      { path: 'services/core', label: 'services/core', depth: 1, root: false, initialized: true, available: true, current_branch: 'main', detached: false, commit_sha: 'b1' },
    ]
    vi.mocked(api.gitOverview).mockImplementation(async (_id, repository = '') => overview({ repository, repositories }))

    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Repositórios do projeto')
    expect(screen.queryByLabelText('Repositório ativo')).toBeNull()
    expect(screen.getAllByText('services/core').length).toBeGreaterThan(0)
    openTab('Branches')
    fireEvent.click(await screen.findByRole('button', { name: 'Fetch de origin' }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Executar em services/core' }))
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    await waitFor(() => expect(api.gitFetch).toHaveBeenCalledWith('ses_1', 'origin', ''))
    expect(api.gitFetch).not.toHaveBeenCalledWith('ses_1', 'origin', 'services/core')
  })

  it('warns when the repository has no Git identity for manual commits', async () => {
    vi.mocked(api.gitOverview).mockResolvedValue(overview({ has_identity: false }))
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    expect((await screen.findByRole('button', { name: /Commitar \(0\)/ })).hasAttribute('disabled')).toBe(true)
    openTab('Definições')
    expect(screen.getByRole('button', { name: /Commitar todos/ }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByText(/não tem/)).toBeTruthy()
  })

  it('locks the toggle when the project always commits', async () => {
    vi.mocked(api.gitOverview).mockResolvedValue(overview({ commit_mode: 'auto', commit_mode_fixed: true }))
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    await screen.findByText('Alterações locais')
    openTab('Definições')
    const manual = screen.getByRole('button', { name: /Sem auto-commit/ })
    expect(manual.hasAttribute('disabled')).toBe(true)
  })

  it('explains itself when the repository cannot be inspected', async () => {
    vi.mocked(api.gitOverview).mockResolvedValue(overview({ available: false, unavailable: 'git executable not found' }))
    render(<GitDrawer session={session} busy={false} onClose={vi.fn()}/>)
    expect(await screen.findByText(/git executable not found/)).toBeTruthy()
  })
})
