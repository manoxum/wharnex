import { useEffect, useRef, useState } from 'react'
import { InternalWindow } from '../../workspace/window/InternalWindow'
import { ConfirmationDialog } from '../../presentation/dialogs/ConfirmationDialog'
import { Button } from '../../presentation/workbench'
import { api } from '../../../lib/transport/http/api'
import { loadCliReview, type ReviewRepository } from '../../../lib/engine/work/review'
import type { CliBaseline } from '../../../lib/engine/work'
import { GitDiffReview, GitWorktreeChangeRow, WorktreeDiffModal, type WorktreeDiffState } from '../../git/review'

export function CliReviewDialog({ sessionId, summary, truncated, baseline, onClose }: {
  sessionId: string; summary: string; truncated?: boolean; baseline?: CliBaseline; onClose: () => void
}) {
  const sequence = useRef(0)
  const [repositories, setRepositories] = useState<ReviewRepository[]>([]), [error, setError] = useState('')
  const [busy, setBusy] = useState(true), [file, setFile] = useState<WorktreeDiffState>(), [commit, setCommit] = useState<ReviewRepository>()
  useEffect(() => {
    let alive = true
    void loadCliReview(sessionId, baseline).then((value) => { if (alive) setRepositories(value) }).catch((failure) => { if (alive) setError(failure instanceof Error ? failure.message : 'Não foi possível obter os diffs.') }).finally(() => { if (alive) setBusy(false) })
    return () => { alive = false; sequence.current++ }
  }, [sessionId, baseline])
  const openFile = async (repository: ReviewRepository, path: string) => {
    const request = ++sequence.current
    try {
      const initialFile = await api.gitFileDiff(sessionId, path, repository.path)
      const targets = repositories.flatMap((entry) => entry.files.map((item) => ({ repository: entry.path, repositoryLabel: entry.label, file: item })))
      const initialTarget = targets.find((item) => item.repository === repository.path && item.file.path === path)!
      if (request === sequence.current) setFile({ initialFile, initialTarget, targets })
    } catch (failure) { if (request === sequence.current) setError(failure instanceof Error ? failure.message : 'Não foi possível abrir o diff.') }
  }
  if (file) return <WorktreeDiffModal sessionId={sessionId} state={file} onClose={() => setFile(undefined)}/>
  if (commit?.committed) return <InternalWindow title={`Commits · ${commit.label}`} onClose={() => setCommit(undefined)} maximizable>
    <div role="dialog" aria-label="Diferenças dos commits" className="flex h-[min(82vh,850px)] w-[min(94vw,1500px)] min-w-0 flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-bg text-whx-text">
      <header className="border-b border-whx-border-soft px-4 py-3 text-whx-label">{commit.committed.from.slice(0, 12)} → {commit.committed.to.slice(0, 12)}</header>
      <div className="min-h-0 min-w-0 flex-1"><GitDiffReview sessionId={sessionId} diff={commit.committed.diff} fragmentOnly emptyText="Os commits não têm diferenças de conteúdo."/></div>
      {commit.committed.truncated && <p className="text-whx-caption text-whx-warning">O diff foi limitado para apresentação.</p>}
    </div>
  </InternalWindow>
  return <>
    <ConfirmationDialog title="Resumo e alterações da CLI" description="Resumo nativo do engine e diffs reais do Git. A comparação cobre o período do ciclo; pode incluir edições concorrentes de outros intervenientes."
      icon="git" error={error} onCancel={onClose} actions={[{ label: 'Fechar', run: onClose }]}>
      <div className="grid min-w-0 gap-3">
        <section className="rounded-lg bg-whx-bg p-3"><h3 className="!m-0 !text-whx-label !font-semibold">Resumo do engine</h3><p className="!mb-0 mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-whx-label text-whx-soft">{summary || 'O engine não gravou um resumo final neste ciclo.'}</p>{truncated && <small className="text-whx-warning">Resumo limitado para apresentação.</small>}</section>
        {(!baseline || baseline.error) && <p className="!m-0 text-whx-caption text-whx-warning">{baseline?.error || 'Não existe referência Git inicial para este ciclo; os ficheiros abaixo representam o worktree atual.'}</p>}
        {busy && <p role="status" className="!m-0 text-whx-label text-whx-faint">A consultar o Git…</p>}
        {repositories.map((repository) => <section key={repository.path} className="grid min-w-0 gap-2 rounded-lg border border-whx-border-soft p-3">
          <strong className="text-whx-label">{repository.path ? repository.label : 'Superprojeto'}</strong>
          {repository.error && <p className="!m-0 text-whx-caption text-whx-warning">{repository.error}</p>}
          {!!repository.beforeDirty.length && <p className="!m-0 text-whx-caption text-whx-warning">Já existiam {repository.beforeDirty.length} ficheiros alterados antes do ciclo. Não são atribuídos automaticamente à CLI.</p>}
          {repository.committed && <Button icon="git" onClick={() => setCommit(repository)}>Comparar commits · {repository.committed.from.slice(0, 8)} → {repository.committed.to.slice(0, 8)}</Button>}
          {!repository.files.length && <p className="!m-0 text-whx-caption text-whx-faint">Sem alterações pendentes no worktree.</p>}
          {!!repository.files.length && <ul className="m-0 grid min-w-0 list-none divide-y divide-whx-border-soft overflow-hidden rounded-lg border border-whx-border-soft bg-whx-bg p-0">
            {repository.files.map((item) => <GitWorktreeChangeRow key={`${item.kind}:${item.path}`} repositoryName={repository.path ? repository.label : 'Superprojeto'} root={!repository.path} file={item} disabled={false} showOrigin={false} onOpenDiff={() => void openFile(repository, item.path)}/>)}
          </ul>}
        </section>)}
      </div>
    </ConfirmationDialog>

  </>
}
