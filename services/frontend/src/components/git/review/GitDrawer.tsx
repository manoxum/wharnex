import { GitCanvas } from './presentation/GitCanvas'
import { GitRepositorySummary } from '../history/GitRepositorySummary'
import { RepositorySettings, BranchSection, PendingSection } from './sections'
import { GitStudioFrame } from './presentation/GitStudioFrame'
import { GitPanelHeader } from './presentation/GitPanelHeader'
import { GitTabContent } from './presentation/GitTabContent'
import { gitTabLabel } from './gitTabModel'
import { GitRepositoryFrame } from './presentation/GitRepositoryFrame'
import { GitTabs, type GitTab, type GitChangesTab } from './GitTabs'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GitOperationPreview, GitOverview, GitPendingCommit, Session } from '../../../types'
import { api, APIError } from '../../../lib/transport/http/api'
import { announceGitChanged } from '../../../lib/git/workflow/gitLiveSync'
import { useGitLiveRefresh } from '../../../lib/git/workflow/useGitLiveRefresh'
import { confirmDialog } from '../../../lib/desktop/bridge/appDialog'
import { Icon } from '../../presentation/chrome/Icon'
import { InternalWindow } from '../../workspace/window/InternalWindow'
import { ContentSkeleton } from '../../presentation/chrome/Skeleton'
import { GitDiffReview } from './GitDiffReview'
import { GitOperationModal, type GitOperationTarget } from './GitOperationModal'
import { GitContributorsSection } from '../history/GitContributorsSection'
import { GitProjectPublication } from '../publication'
import { HistorySection } from '../history'
import { GitChangesPanel, visibleChangesRepositories, gitPushMessage } from './changes'
import { releaseTagName } from '../release/GitReleaseTag'
import { ConflictResolverModal } from '../../editor/inspector/ConflictResolverModal'
import { currentBranch, loadGitProjectOverviews, repositoryLabel, repositoryRemote, type GitRepositoryOverviewEntry } from '../../../lib/git/workflow/gitProjectOverview'
import { worktreeKey } from '../../../lib/git/workflow/gitWorktreeKey'
import { useGitOperationFlow } from '../../../lib/git/workflow/useGitOperationFlow'
import { useGitConflictReview } from '../../../lib/git/workflow/useGitConflictReview'

import { WorktreeDiffModal, type WorktreeDiffState } from './changes/WorktreeDiffModal'

export function GitDrawer({ session, busy, onClose, onError, onSession, onResolveConflictWithGPT, onOpenGitConflictChat }: {
  session: Session
  busy: boolean
  onClose: () => void
  onError?: (message: string) => void
  onSession?: (session: Session) => void
  onResolveConflictWithGPT?: (session: Session) => Promise<void>
  onOpenGitConflictChat?: (session: Session) => Promise<void>
}) {
  const [overview, setOverview] = useState<GitOverview | null>(null)
  const [repositoryEntries, setRepositoryEntries] = useState<GitRepositoryOverviewEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [notice, setNotice] = useState('')
  const [noticeError, setNoticeError] = useState(false)
  const [openDiff, setOpenDiff] = useState<GitPendingCommit | null>(null)
  const [worktreeDiff, setWorktreeDiff] = useState<WorktreeDiffState | null>(null)
  const [mergeRef, setMergeRef] = useState('')
  const [remoteMergeTarget, setRemoteMergeTarget] = useState('')
  const [remoteMergeSources, setRemoteMergeSources] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<GitTab>('changes')
  const [activeChangesTab, setActiveChangesTab] = useState<GitChangesTab>('working')
  const [selectedWorktree, setSelectedWorktree] = useState<Set<string>>(new Set())
  const [worktreeCommitMessage, setWorktreeCommitMessage] = useState('')

  const report = useCallback((error: unknown) => {
    const message = error instanceof APIError ? error.message : error instanceof Error ? error.message : String(error)
    setNotice(message)
    setNoticeError(true)
    onError?.(message)
  }, [onError])

  const loadOverview = useCallback(async () => {
    const next = await loadGitProjectOverviews(session.id)
    setOverview(next.root)
    setRepositoryEntries(next.entries)
    return next.root
  }, [session.id])

  const refresh = useCallback(async () => {
    try {
      await loadOverview()
    } catch (error) {
      report(error)
    } finally {
      setLoading(false)
    }
  }, [loadOverview, report])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { void refresh() }, [session.last_host_applied_at, session.state, refresh])
  useGitLiveRefresh(session.id, refresh)
  useEffect(() => {
    const committable = new Set(repositoryEntries.flatMap((entry) => (entry.overview?.working.files || [])
      .filter((file) => file.kind === 'change' || file.kind === 'gitlink')
      .map((file) => worktreeKey(entry.repository.path, file.path))))
    setSelectedWorktree((currentSelection) => new Set(Array.from(currentSelection).filter((key) => committable.has(key))))
  }, [repositoryEntries])

  const localBranches = useMemo(() => (overview?.branches || []).filter((branch) => !branch.remote), [overview])
  const remoteBranches = useMemo(() => (overview?.branches || []).filter((branch) => branch.remote), [overview])
  const current = useMemo(() => localBranches.find((branch) => branch.current), [localBranches])
  const pending = overview?.pending || []
  const availableEntries = useMemo(() => repositoryEntries.filter((entry) => entry.repository.available && entry.overview), [repositoryEntries])
  const repositoryTargets = useMemo<GitOperationTarget[]>(() => repositoryEntries.map((entry) => {
    const branch = currentBranch(entry.overview)
    return {
      path: entry.repository.path,
      label: repositoryLabel(entry),
      branch: entry.overview?.detached ? 'HEAD destacado' : branch?.name || entry.repository.current_branch || 'sem branch',
      detail: branch?.has_upstream && !branch.gone ? branch.upstream : 'branch apenas local',
      ahead: branch?.ahead || 0,
      behind: branch?.behind || 0,
      available: entry.repository.available && Boolean(entry.overview),
    }
  }), [repositoryEntries])

  const { operation, runGitOperation, reviewGitOperation, selectRepositories, previewsForRepositories, closeOperation } = useGitOperationFlow({
    sessionId: session.id, onSession, loadOverview, report, repositoryTargets, availableEntries, setWorking, setNotice, setNoticeError,
  })
  const { conflictReview, conflictMessage, closeConflictReview } = useGitConflictReview({
    session, strategy: overview?.conflict_strategy, onSession, onResolveConflictWithGPT, onOpenGitConflictChat, report,
  })
  async function runForRepositories(targets: string[], action: (entry: GitRepositoryOverviewEntry) => Promise<string>) {
    const successes: string[] = []
    const failures: string[] = []
    for (const target of targets) {
      const entry = availableEntries.find((item) => item.repository.path === target)
      if (!entry) continue
      const label = repositoryLabel(entry)
      try { successes.push(`${label}: ${await action(entry)}`) }
      catch (error) { failures.push(`${label}: ${error instanceof Error ? error.message : String(error)}`) }
    }
    if (failures.length) throw new Error(`${successes.length ? `${successes.length} repositório(s) concluído(s). ` : ''}Falhou em ${failures.join(' | ')}`)
    if (successes.length === 1) return successes[0].replace(/^[^:]+: /, '')
    return `Operação concluída em ${successes.length} repositórios.`
  }

  async function run(action: () => Promise<void>, syncSession = false) {
    setWorking(true)
    setNotice('')
    setNoticeError(false)
    try {
      await action()
      await refresh()
      announceGitChanged(session.id)
      if (syncSession && onSession) onSession(await api.getSession(session.id))
    } catch (error) {
      report(error)
    } finally {
      setWorking(false)
    }
  }


  const disabled = busy || working || loading
  async function copyGitText(value: string, success: string) {
    try {
      await navigator.clipboard.writeText(value)
      setNoticeError(false)
      setNotice(success)
    } catch (error) {
      report(error)
    }
  }


  function toggle(id: string) {
    setSelected((currentSelection) => {
      const next = new Set(currentSelection)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function commit(ids: string[]) {
    const title = ids.length ? 'A criar commits selecionados' : 'A criar commits'
    const detail = ids.length ? `${ids.length} registo(s) selecionado(s) serão adicionados ao histórico local.` : 'A fila pendente será registada no histórico local.'
    await reviewGitOperation(title, detail,
      async () => [await api.gitPreview(session.id, { operation: 'commit', pending_ids: ids })],
      async () => {
        const result = await api.commitGitPending(session.id, ids)
        setSelected(new Set())
        const made = result.outcomes.filter((outcome) => outcome.commit_sha).length
        const skipped = result.outcomes.filter((outcome) => outcome.skipped).length
        return `${made} commit(s) criado(s)${skipped ? `, ${skipped} registo(s) obsoleto(s) retirado(s)` : ''}.`
      },
    )
  }


  return <GitCanvas view={activeTab}>
    <GitPanelHeader branch={overview?.available ? overview.detached ? 'HEAD destacado' : current?.name || overview.current_branch || 'sem branch' : undefined} disabled={disabled} onRefresh={() => void refresh()} onClose={onClose} publication={overview?.available ? <GitProjectPublication compact sessionId={session.id} entries={repositoryEntries} summaryEntries={activeTab === 'changes' ? visibleChangesRepositories(repositoryEntries) : repositoryEntries} disabled={disabled} flow={{ reviewGitOperation }} loadOverview={loadOverview}/> : undefined}/>

    {overview?.available && <div className="m-0 w-full shrink-0"><GitTabs active={activeTab} onChange={setActiveTab} overview={overview}/></div>}
    {loading && <ContentSkeleton label="A carregar estado do repositório" rows={5}/>}
    {!loading && overview && !overview.available && <p className="git-empty warning-card">Não foi possível inspecionar o repositório: {overview.unavailable}</p>}

    {overview?.available && <GitStudioFrame reviewing={activeTab === 'changes' && activeChangesTab === 'working'} preview={worktreeDiff ? <WorktreeDiffModal key={`${worktreeDiff.initialTarget.repository}:${worktreeDiff.initialTarget.file.path}`} embedded sessionId={session.id} state={worktreeDiff} onClose={() => setWorktreeDiff(null)}/> : undefined}><GitRepositoryFrame tabsOutside overview={overview} active={activeTab} onChange={setActiveTab}
      publication={<GitRepositorySummary compact entries={activeTab === 'changes' ? visibleChangesRepositories(repositoryEntries) : repositoryEntries}/>}
      notices={<>{notice && <p className={`git-notice ${noticeError ? 'error-card' : ''}`} role={noticeError ? 'alert' : 'status'}>{notice}</p>}
      {overview.conflict && <div className="git-conflict-card warning-card">
        <strong>Conflito de Git em resolução</strong>
        <p>A integrar <code>{overview.conflict.ref}</code>. A resolução está no chat e o merge será concluído localmente quando chegar.</p>
      </div>}
      {overview.in_progress && <p className="git-notice warning-card">Há um <strong>{overview.in_progress}</strong> em curso no host. Termine-o ou aborte-o antes de aplicar ou fazer merge.</p>}</>}>
      <GitTabContent label={gitTabLabel(activeTab)} stretch={activeTab === 'changes'}>
        {activeTab === 'changes' && <GitChangesPanel
          sessionId={session.id} entries={repositoryEntries} disabled={disabled}
          active={activeChangesTab} onChange={setActiveChangesTab} activeDiff={worktreeDiff ? worktreeKey(worktreeDiff.initialTarget.repository, worktreeDiff.initialTarget.file.path) : undefined}
          selected={selectedWorktree} message={worktreeCommitMessage} onMessageChange={setWorktreeCommitMessage}
          onToggle={(key) => setSelectedWorktree((currentSelection) => {
            const next = new Set(currentSelection)
            if (next.has(key)) next.delete(key)
            else next.add(key)
            return next
          })}
          resetCommit={() => { setSelectedWorktree(new Set()); setWorktreeCommitMessage('') }}
          flow={{ reviewGitOperation, selectRepositories, previewsForRepositories }}
          loadOverview={loadOverview} runForRepositories={runForRepositories}
          repositoryTargets={repositoryTargets} conflictMessage={conflictMessage}
          onOpenDiff={(repositoryPath, path) => void (async () => {
            try {
              const targets = repositoryEntries.flatMap((entry) => (entry.overview?.working.files || []).map((file) => ({
                repository: entry.repository.path, repositoryLabel: repositoryLabel(entry), file,
              })))
              const initialTarget = targets.find((target) => target.repository === repositoryPath && target.file.path === path)
              if (!initialTarget) throw new Error(`Não foi possível localizar ${path} no worktree atual.`)
              const initialFile = await api.gitFileDiff(session.id, path, repositoryPath)
              setWorktreeDiff({ initialFile, initialTarget, targets })
            } catch (error) { report(error) }
          })()}
        />}
        {activeTab === 'history' && availableEntries.map((entry) => <HistorySection key={entry.repository.path || '__root__'} sessionId={session.id} repository={entry.repository.path} repositoryLabel={repositoryEntries.length > 1 ? repositoryLabel(entry) : undefined} branches={entry.overview!.branches}/>)}
        {activeTab === 'contributors' && availableEntries.map((entry) => <GitContributorsSection key={entry.repository.path || '__root__'} sessionId={session.id} repository={entry.repository.path} repositoryLabel={repositoryEntries.length > 1 ? repositoryLabel(entry) : undefined}/>)}
        {activeTab === 'branches' && <BranchSection
          sessionId={session.id} repository="" allowCurrentSwitch={availableEntries.length > 1}
          current={current?.name || overview.current_branch} detached={overview.detached}
          localBranches={localBranches} remoteBranches={remoteBranches} remotes={overview.remotes}
          projectVersion={overview.project_version || ''} tags={overview.tags || []}
          disabled={disabled} mergeRef={mergeRef} onMergeRefChange={setMergeRef}
          remoteMergeTarget={remoteMergeTarget} remoteMergeSources={remoteMergeSources}
          onRemoteMergeTargetChange={setRemoteMergeTarget} onRemoteMergeSourcesChange={setRemoteMergeSources}
          onRemoteMerge={() => selectRepositories(
            'A integrar branches remotas',
            `A integrar ${remoteMergeSources.join(', ')} em ${remoteMergeTarget} sem alterar a branch local.`,
            async (paths) => {
              const message = await runForRepositories(paths, async (entry) => {
                const result = await api.gitRemoteMerge(session.id, remoteMergeTarget, remoteMergeSources, entry.repository.path)
                if (result.outcome === 'conflict') return result.conflict_id ? conflictMessage(result.conflict_id, `Merge remoto encontrou conflito em ${result.conflict_ref}; nenhuma branch local ou remota foi alterada.`) : (result.detail || `Merge remoto encontrou conflito em ${result.conflict_ref}.`)
                return `Merge remoto em ${result.target_ref}: ${result.outcome}${result.push_outcome ? ` · push ${result.push_outcome}` : ''}.`
              })
              setRemoteMergeSources([])
              return message
            },
            true,
            repositoryTargets,
            async (paths) => {
              const previews: GitOperationPreview[] = []
              for (const path of paths) {
                const entry = availableEntries.find((item) => item.repository.path === path)
                if (!entry?.overview) continue
                const selectedRefs = new Set([remoteMergeTarget, ...remoteMergeSources])
                const remotes = entry.overview.branches.filter((branch) => selectedRefs.has(branch.name) && branch.remote).map((branch) => branch.remote!)
                for (const source of remoteMergeSources) previews.push(await api.gitPreview(session.id, { operation: 'merge', repository: entry.repository.path, base_ref: remoteMergeTarget, ref: source, refresh_remotes: remotes }))
              }
              return previews
            },
          )}
          onMerge={() => selectRepositories(
            'A integrar branch',
            `A fazer merge de ${mergeRef} na branch atual.`,
            async (paths) => {
              const message = await runForRepositories(paths, async (entry) => {
                const result = await api.gitMerge(session.id, mergeRef, entry.repository.path)
                return result.conflict_id ? conflictMessage(result.conflict_id, `Merge de ${result.ref} entrou em conflito.`) : (result.detail || `Merge de ${result.ref}: ${result.outcome}.`)
              })
              setMergeRef('')
              return message
            },
            true,
            repositoryTargets,
            (paths) => previewsForRepositories(paths, (entry) => api.gitPreview(session.id, { operation: 'merge', repository: entry.repository.path, ref: mergeRef })),
          )}
          onFetch={(remote) => selectRepositories(
            'A procurar alterações na origem',
            `Escolha os repositórios cujas referências remotas serão atualizadas.`,
            async (paths) => runForRepositories(paths, async (entry) => {
              const selectedRemote = repositoryRemote(entry, remote)
              if (!selectedRemote) throw new Error('Este repositório não tem remoto configurado.')
              await api.gitFetch(session.id, selectedRemote, entry.repository.path)
              return `Fetch de ${selectedRemote} concluído.`
            }),
          )}
          onPull={(remote) => selectRepositories(
            'A integrar alterações da origem',
            'Escolha os repositórios que devem receber alterações da respetiva branch remota.',
            async (paths) => runForRepositories(paths, async (entry) => {
              const selectedBranch = currentBranch(entry.overview)
              const selectedRemote = repositoryRemote(entry, remote)
              if (!selectedBranch || !selectedRemote) throw new Error('Este repositório não tem branch/remoto disponível para pull.')
              const result = await api.gitPull(session.id, selectedRemote, selectedBranch.name, entry.repository.path)
              return result.conflict_id ? conflictMessage(result.conflict_id, `Pull de ${result.ref} encontrou conflito.`) : (result.detail || `Pull de ${result.ref}: ${result.outcome}.`)
            }),
            true,
            repositoryTargets,
            (paths) => previewsForRepositories(paths, async (entry) => {
              const selectedBranch = currentBranch(entry.overview)
              const selectedRemote = repositoryRemote(entry, remote)
              if (!selectedBranch || !selectedRemote) throw new Error('Este repositório não tem branch/remoto disponível para pull.')
              return api.gitPreview(session.id, { operation: 'pull', repository: entry.repository.path, remote: selectedRemote, branch: selectedBranch.name })
            }),
          )}
          onSwitch={(branch) => selectRepositories(
            'A alternar branch',
            `Escolha os repositórios onde pretende alternar para ${branch}.`,
            async (paths) => runForRepositories(paths, async (entry) => { await api.gitSwitch(session.id, branch, entry.repository.path); return `Branch alterada para ${branch}.` }),
            true,
          )}
          onCreateBranch={(branch, startPoint) => selectRepositories(
            'A criar branch',
            `Escolha os repositórios onde ${branch} será criada.`,
            async (paths) => runForRepositories(paths, async (entry) => { await api.gitCreateBranch(session.id, branch, startPoint, entry.repository.path); return `Branch ${branch} criada a partir de ${startPoint || 'HEAD'}.` }),
          )}
          onDeleteBranch={(branch) => void (async () => {
            const confirmed = await confirmDialog({ title: `Remover branch ${branch}?`, message: 'Branches locais usam remoção segura sem força; branches remotas são removidas do remoto selecionado sem force push.', tone: 'danger', confirmLabel: 'Remover branch' })
            if (!confirmed) return
            selectRepositories('A remover branch', `Escolha os repositórios onde ${branch} será removida.`, async (paths) => runForRepositories(paths, async (entry) => { await api.gitDeleteBranch(session.id, branch, entry.repository.path); return `Branch ${branch} removida.` }))
          })()}
          onCopyBranch={(branch) => void copyGitText(branch, `Nome da branch ${branch} copiado.`)}
          onCopyTag={(tag) => void copyGitText(tag, `Tag ${tag} copiada.`)}
          onGenerateReleaseNotes={async (branch) => (await api.gitGenerateReleaseNotes(session.id, branch, '')).body}
          onCreateRelease={(input) => runGitOperation(
            'A publicar release',
            `A criar ${releaseTagName(overview.project_version || '', input.tag_suffix)} a partir de ${input.branch} e a publicar a release no remoto dessa branch.`,
            async () => {
              const result = await api.gitCreateRelease(session.id, input, '')
              return `Release ${result.tag} publicada${result.release_url ? ` · ${result.release_url}` : ''}.`
            },
          )}
          onPush={(remote) => selectRepositories(
            'A publicar alterações',
            'Escolha os repositórios cujas branches locais serão publicadas.',
            async (paths) => runForRepositories(paths, async (entry) => {
              const selectedBranch = currentBranch(entry.overview)
              const selectedRemote = repositoryRemote(entry, remote)
              if (!selectedBranch || !selectedRemote) throw new Error('Este repositório não tem branch/remoto disponível para push.')
              const result = await api.gitPush(session.id, selectedRemote, selectedBranch.name, !selectedBranch.has_upstream, entry.repository.path)
              if (result.conflict_id) return conflictMessage(result.conflict_id, gitPushMessage(result.outcome, result.integrated, result.conflict_id))
              return result.detail || gitPushMessage(result.outcome, result.integrated, result.conflict_id)
            }),
            true,
            repositoryTargets,
            (paths) => previewsForRepositories(paths, async (entry) => {
              const selectedBranch = currentBranch(entry.overview)
              const selectedRemote = repositoryRemote(entry, remote)
              if (!selectedBranch || !selectedRemote) throw new Error('Este repositório não tem branch/remoto disponível para push.')
              return api.gitPreview(session.id, { operation: 'push', repository: entry.repository.path, remote: selectedRemote, branch: selectedBranch.name })
            }),
          )}
        />}
        {activeTab === 'settings' && <>
          <RepositorySettings overview={overview} disabled={disabled}
            onCopyRemote={(name, url) => void copyGitText(url, `URL de ${name} copiada.`)}
            onChange={(mode) => run(async () => { await api.setGitCommitMode(session.id, mode) })}
            onConflictStrategy={(strategy) => run(async () => { await api.setGitConflictStrategy(session.id, strategy) })}
            onAuthorSettings={(settings) => run(async () => { await api.setGitAuthorSettings(session.id, settings) })}
          />
          <PendingSection
            pending={pending} selected={selected} disabled={disabled} hasIdentity={overview.has_identity}
            commitMode={overview.commit_mode} onToggle={toggle} onCommitAll={() => void commit([])}
            onCommitSelected={() => void commit(Array.from(selected))}
            onDiscard={(id) => void run(async () => { await api.discardGitPending(session.id, [id]) })}
            onOpenDiff={(record) => void (async () => {
              try { setOpenDiff(await api.gitPendingCommit(session.id, record.id)) } catch (error) { report(error) }
            })()}
          />
        </>}
      </GitTabContent>
    </GitRepositoryFrame></GitStudioFrame>}

    {openDiff && <DiffModal sessionId={session.id} record={openDiff} onClose={() => setOpenDiff(null)} />}
    {operation && <GitOperationModal operation={operation} sessionId={session.id} onClose={closeOperation}/>}
    {conflictReview && <ConflictResolverModal session={conflictReview.session} initialWorkbench={conflictReview.workbench} strategy={conflictReview.strategy} busy={busy || working} onClose={() => void closeConflictReview()} onSession={(updated) => onSession?.(updated)} onDelegateToGPT={async (updated) => { await onResolveConflictWithGPT?.(updated) }}/>}
  </GitCanvas>
}



function DiffModal({ sessionId, record, onClose }: { sessionId: string; record: GitPendingCommit; onClose: () => void }) {
  return createPortal(<InternalWindow title={`Diff de ${record.subject}`} onClose={onClose} layerClassName="git-diff-backdrop">
    <div className="git-diff-modal" role="dialog" aria-modal="false" aria-label={`Diff de ${record.subject}`}>
      <header><div><span className="panel-kicker">Registo Wharnex</span><strong>{record.subject}</strong></div><button type="button" className="agent-drawer-icon" onClick={onClose} aria-label="Fechar diff"><Icon name="close" size={13}/></button></header>
      <GitDiffReview sessionId={sessionId} diff={record.diff} emptyText="Sem diff registado."/>
      {record.diff_truncated && <p className="git-hint">O diff foi truncado para apresentação; o commit usa sempre o conteúdo atual dos ficheiros.</p>}
      <details className="git-message-preview"><summary>Mensagem de commit</summary><pre>{record.message}</pre></details>
    </div>
  </InternalWindow>, document.body)
}
