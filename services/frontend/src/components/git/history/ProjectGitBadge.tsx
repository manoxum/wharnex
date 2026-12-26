import { GitContextIdentity } from './context'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GitOverview, Session } from '../../../types'
import { api } from '../../../lib/transport/http/api'
import { announceHeaderPopover, subscribeOtherHeaderPopover } from '../../../lib/desktop/bridge/headerPopover'
import { announceGitChanged } from '../../../lib/git/workflow/gitLiveSync'
import { claimGitAutoFetch } from '../../../lib/git/workflow/autoFetchClaim'
import { useGitLiveRefresh } from '../../../lib/git/workflow/useGitLiveRefresh'
import { useGitOperationFlow, type GitQuickCommitAction } from '../../../lib/git/workflow/useGitOperationFlow'
import { currentBranch, loadGitProjectOverviews, repositoryLabel, repositoryRemote, repositoryOutgoing, type GitRepositoryOverviewEntry } from '../../../lib/git/workflow/gitProjectOverview'
import { Icon } from '../../presentation/chrome/Icon'
import { GitOperationModal, type GitOperationTarget } from '../review/GitOperationModal'
import { GitQuickMenu } from './quickmenu'
import { copyEditorText } from '../../../lib/editor/files'

// Each turn contacts the remote of every repository of the project, submodules included.
const AUTO_FETCH_MS = 5 * 60_000

export function ProjectGitBadge({ session, sessionID, busy, onSession, onSync }: { session?: Session; sessionID?: string; busy: boolean; onSession?: (session: Session) => void; onSync?: () => void }) {
  const id = session?.id || sessionID || ''
  const [snapshot, setSnapshot] = useState<{ id: string; root: GitOverview; entries: GitRepositoryOverviewEntry[] }>()
  const overview = snapshot?.id === id ? snapshot.root : undefined
  const entries = snapshot?.id === id ? snapshot.entries : []
  const activeID = useRef(id); activeID.current = id
  const [open, setOpen] = useState(false)
  const [working, setWorking] = useState(false)
  const [branch, setBranch] = useState('')
  const [notice, setNotice] = useState('')
  const [, setNoticeError] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLElement>(null)
  const autoFetchRunning = useRef(false)

  const refresh = useCallback(async () => {
    if (!id) throw new Error('Sessão Git ainda não disponível.')
    const next = await loadGitProjectOverviews(id)
    if (activeID.current === id) { setSnapshot({ id, ...next }); setBranch(value => next.root.branches.some(item => item.name === value) ? value : next.root.current_branch || '') }
    return next.root
  }, [id])

  useEffect(() => { setOpen(false); setNotice(''); setBranch('') }, [id])
  useEffect(() => {
    let alive = true
    if (!id) { setSnapshot(undefined); return }
    void loadGitProjectOverviews(id).then((next) => {
      if (!alive) return
      setSnapshot({ id, ...next }); setBranch(value => next.root.branches.some(item => item.name === value) ? value : next.root.current_branch || '')
    }).catch(() => {})
    return () => { alive = false }
  }, [id, session?.state, session?.last_host_applied_at])

  useGitLiveRefresh(id, refresh)

  useEffect(() => subscribeOtherHeaderPopover('git', () => setOpen(false)), [])
  useEffect(() => {
    if (!open) return
    const closePopup = () => { setOpen(false) }
    const inside = (target: EventTarget | null) => target instanceof Node && (rootRef.current?.contains(target) === true || menuRef.current?.contains(target) === true)
    const onPointerDown = (event: PointerEvent) => { if (!inside(event.target)) closePopup() }
    const onFocusIn = (event: FocusEvent) => { if (!inside(event.target)) closePopup() }
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') closePopup() }
    document.addEventListener('pointerdown', onPointerDown, true); document.addEventListener('focusin', onFocusIn, true); document.addEventListener('keydown', onKeyDown, true); window.addEventListener('blur', closePopup)
    return () => { document.removeEventListener('pointerdown', onPointerDown, true); document.removeEventListener('focusin', onFocusIn, true); document.removeEventListener('keydown', onKeyDown, true); window.removeEventListener('blur', closePopup) }
  }, [open])

  const availableEntries = entries.filter((entry) => entry.repository.available && entry.overview)
  const targets: GitOperationTarget[] = entries.map((entry) => { const active = currentBranch(entry.overview); return { path: entry.repository.path, label: repositoryLabel(entry), branch: entry.overview?.detached ? 'HEAD destacado' : active?.name || entry.repository.current_branch || 'sem branch', detail: active?.has_upstream && !active.gone ? active.upstream : 'branch apenas local', ahead: active?.ahead || 0, behind: active?.behind || 0, available: entry.repository.available && Boolean(entry.overview) } })
  const currentBranchName = overview?.detached ? 'HEAD destacado' : overview?.current_branch || 'sem branch'
  const workingCount = entries.reduce((sum, entry) => sum + (entry.overview?.working.files.filter(file => file.kind !== 'submodule' && file.kind !== 'embedded_repository').length || 0), 0)
  const pendingCommitCount = entries.reduce((sum, entry) => sum + (entry.overview?.pending.length || 0), 0)
  const outgoingCount = entries.reduce((sum, entry) => sum + repositoryOutgoing(entry), 0)
  const gitStateLabel = gitProjectStateLabel(workingCount, pendingCommitCount, outgoingCount)
  const report = useCallback((error: unknown) => {
    setNotice(error instanceof Error ? error.message : String(error)); setNoticeError(true)
  }, [])
  const { operation, selectRepositories, previewsForRepositories, closeOperation } = useGitOperationFlow({
    sessionId: id, onSession, onSync, loadOverview: refresh, report, repositoryTargets: targets, availableEntries, setWorking, setNotice, setNoticeError,
  })

  useEffect(() => {
    if (!id) return
    const timer = window.setInterval(() => {
      if (busy || working || operation || autoFetchRunning.current || !claimGitAutoFetch(id, AUTO_FETCH_MS)) return
      autoFetchRunning.current = true
      void (async () => {
        try {
          const project = await loadGitProjectOverviews(id)
          for (const entry of project.entries) for (const remote of entry.overview?.remotes || []) await api.gitFetch(id, remote.name, entry.repository.path)
          announceGitChanged(id)
        } catch { /* best-effort periodic fetch */ }
        finally { autoFetchRunning.current = false }
      })()
    }, AUTO_FETCH_MS)
    return () => window.clearInterval(timer)
  }, [id, busy, working, operation])

  async function runForRepositories(paths: string[], action: (entry: GitRepositoryOverviewEntry) => Promise<string>) {
    const successes: string[] = []; const failures: string[] = []
    for (const path of paths) {
      const entry = availableEntries.find((item) => item.repository.path === path); if (!entry) continue
      try { successes.push(`${repositoryLabel(entry)}: ${await action(entry)}`) } catch (error) { failures.push(`${repositoryLabel(entry)}: ${error instanceof Error ? error.message : String(error)}`) }
    }
    if (failures.length) throw new Error(`${successes.length ? `${successes.length} repositório(s) concluído(s). ` : ''}Falhou em ${failures.join(' | ')}`)
    return successes.length === 1 ? successes[0].replace(/^[^:]+: /, '') : `Operação concluída em ${successes.length} repositórios.`
  }

  function quickCommitFor(paths: string[]): GitQuickCommitAction | undefined {
    const changed = paths.map((path) => availableEntries.find((entry) => entry.repository.path === path)).filter((entry): entry is GitRepositoryOverviewEntry => Boolean(entry)).map((entry) => ({
      entry,
      files: (entry.overview?.working.files || []).filter((file) => file.kind === 'change' || file.kind === 'gitlink'),
    })).filter((item) => item.files.length > 0)
    const fileCount = changed.reduce((sum, item) => sum + item.files.length, 0)
    if (!fileCount) return undefined
    const missingIdentity = changed.filter((item) => !item.entry.overview?.has_identity).map((item) => repositoryLabel(item.entry))
    return {
      fileCount,
      repositoryCount: changed.length,
      unavailableReason: missingIdentity.length ? `Configure user.name e user.email antes do commit rápido em: ${missingIdentity.join(', ')}.` : undefined,
      run: (message) => runForRepositories(changed.map((item) => item.entry.repository.path), async (entry) => {
        const result = await api.commitGitWorktree(id, message, [], entry.repository.path, true)
        return `Commit ${result.commit_sha.slice(0, 8)} criado com ${result.paths.length} ficheiro(s).`
      }),
    }
  }

  async function copyBranch(name: string) { try { await copyEditorText(name); setNotice(`Nome da branch ${name} copiado.`) } catch { setNotice('Não foi possível copiar o nome da branch.') } }
  const disabled = busy || working || !id || !overview?.available
  return <div ref={rootRef} className="project-git-badge-wrap">
    <button type="button" className={`project-git-badge ${workingCount ? 'has-working' : ''} ${pendingCommitCount ? 'has-pending-commit' : ''} ${outgoingCount ? 'has-outgoing' : ''} ${open ? 'active' : ''}`.trim()} onClick={() => { if (!open) announceHeaderPopover('git'); setOpen((value) => !value) }} aria-expanded={open} aria-label={`Git: ${currentBranchName}, projeto ${overview?.project_version || 'sem versão'}`}>
      <GitContextIdentity branch={currentBranchName} version={overview?.project_version} stateLabel={gitStateLabel} working={workingCount} pending={pendingCommitCount} outgoing={outgoingCount}/>
    </button>
    {open && <GitQuickMenu anchorRef={rootRef} panelRef={menuRef} overview={overview} entries={entries} branch={branch} disabled={disabled} workingCount={workingCount} outgoingCount={outgoingCount} onPick={setBranch} onCopy={copyBranch} onSwitch={() => selectRepositories('A alternar branch', `Escolha os repositórios onde pretende alternar para ${branch}.`, async (paths) => runForRepositories(paths, async (entry) => { await api.gitSwitch(id, branch, entry.repository.path); return `Branch alterada para ${branch}.` }), true)} notice={notice} actions={<div className="grid grid-cols-3 gap-2 [&>button]:inline-flex [&>button]:min-h-8 [&>button]:items-center [&>button]:justify-center [&>button]:gap-1.5 [&>button]:rounded-md [&>button]:border [&>button]:border-whx-border [&>button]:bg-whx-surface [&>button]:px-2 [&>button]:py-1.5 [&>button]:text-whx-caption [&>button]:font-medium [&>button]:text-whx-soft [&>button:hover]:bg-whx-hover [&>button:disabled]:opacity-40 [&>button.primary]:border-whx-primary/30 [&>button.primary]:bg-whx-selection [&>button.primary]:text-whx-primary">
        <button type="button" disabled={disabled || !availableEntries.some((entry) => entry.overview!.remotes.length)} onClick={() => selectRepositories('A procurar alterações na origem', 'Escolha os repositórios cujas referências remotas serão atualizadas.', async (paths) => runForRepositories(paths, async (entry) => { const remote = repositoryRemote(entry); if (!remote) throw new Error('Sem remoto configurado.'); await api.gitFetch(id, remote, entry.repository.path); return `Fetch de ${remote} concluído.` }))}><Icon name="refresh" size={15}/> Fetch</button>
        <button type="button" disabled={disabled} onClick={() => selectRepositories('A integrar alterações da origem', 'Escolha os repositórios que devem receber alterações da respetiva branch remota.', async (paths) => runForRepositories(paths, async (entry) => { const active = currentBranch(entry.overview); const remote = repositoryRemote(entry); if (!active || !remote) throw new Error('Sem branch/remoto disponível.'); const result = await api.gitPull(id, remote, active.name, entry.repository.path); return result.detail || `Pull: ${result.outcome}.` }), true)}><Icon name="arrow-down" size={15}/> Pull</button>
        <button type="button" disabled={disabled} className="primary" onClick={() => selectRepositories(
          'A publicar alterações',
          'Escolha os repositórios cujas branches locais serão publicadas.',
          async (paths) => runForRepositories(paths, async (entry) => { const active = currentBranch(entry.overview); const remote = repositoryRemote(entry); if (!active || !remote) throw new Error('Sem branch/remoto disponível.'); const result = await api.gitPush(id, remote, active.name, !active.has_upstream, entry.repository.path); return result.detail || `Push: ${result.outcome}.` }),
          true,
          targets,
          (paths) => previewsForRepositories(paths, async (entry) => { const active = currentBranch(entry.overview); const remote = repositoryRemote(entry); if (!active || !remote) throw new Error('Sem branch/remoto disponível.'); return api.gitPreview(id, { operation: 'push', repository: entry.repository.path, remote, branch: active.name }) }),
          quickCommitFor,
        )}><Icon name="arrow-up" size={15}/> Push</button>
      </div>}/> }
    {operation && createPortal(<div className="project-git-operation-layer"><GitOperationModal operation={operation} sessionId={id} onClose={closeOperation}/></div>, document.body)}
  </div>
}

function gitProjectStateLabel(working: number, pending: number, outgoing: number) { const parts: string[] = []; if (working) parts.push(`${working} alteração${working === 1 ? '' : 'ões'} sem commit`); if (pending) parts.push(`${pending} commit${pending === 1 ? '' : 's'} pendente${pending === 1 ? '' : 's'}`); if (outgoing) parts.push(`${outgoing} commit${outgoing === 1 ? '' : 's'} por enviar`); return parts.join(' · ') }
