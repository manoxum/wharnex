import { translate as uiText } from '../../../lib/workspace/localization'
import { useEffect, useRef, useState } from 'react'
import { ReviewFrame, RepositoryChanges } from './review'
import { WorkbenchTabs } from '../../presentation/tabs'
import { Button } from '../../presentation/workbench'
import { api } from '../../../lib/transport/http/api'
import { loadCliReview, type ReviewRepository } from '../../../lib/engine/work/review'
import type { CliBaseline } from '../../../lib/engine/work'
import { GitDiffReview, WorktreeDiffModal, type WorktreeDiffState } from '../../git/review'

export function CliReviewDialog({ sessionId, summary, truncated, baseline, onClose }: {
  sessionId: string; summary: string; truncated?: boolean; baseline?: CliBaseline; onClose: () => void
}) {
  const sequence = useRef(0)
  const [tab, setTab] = useState('summary'), [loadingFile, setLoadingFile] = useState('')
  const [repositories, setRepositories] = useState<ReviewRepository[]>([]), [error, setError] = useState('')
  const [busy, setBusy] = useState(true), [file, setFile] = useState<WorktreeDiffState>(), [commit, setCommit] = useState<ReviewRepository>()
  useEffect(() => {
    let alive = true
    void loadCliReview(sessionId, baseline).then((value) => { if (alive) setRepositories(value) }).catch((failure) => { if (alive) setError(failure instanceof Error ? failure.message : 'Não foi possível obter os diffs.') }).finally(() => { if (alive) setBusy(false) })
    return () => { alive = false; sequence.current++ }
  }, [sessionId, baseline])
  const openFile = async (repository: ReviewRepository, path: string) => {
    const request = ++sequence.current
    setLoadingFile(path); setError('')
    try {
      const initialFile = await api.gitFileDiff(sessionId, path, repository.path)
      const targets = repositories.flatMap((entry) => entry.files.map((item) => ({ repository: entry.path, repositoryLabel: entry.label, file: item })))
      const initialTarget = targets.find((item) => item.repository === repository.path && item.file.path === path)!
      if (request === sequence.current) setFile({ initialFile, initialTarget, targets })
    } catch (failure) { if (request === sequence.current) setError(failure instanceof Error ? failure.message : 'Could not open the diff.') }
    finally { if (request === sequence.current) setLoadingFile('') }
  }
  const changed = repositories.reduce((count, repository) => count + repository.files.length,0)
  const back = () => { sequence.current++; setFile(undefined); setCommit(undefined); setLoadingFile('') }
  return <ReviewFrame onClose={onClose}>
    <WorkbenchTabs label={uiText('Review sections')} value={tab} onChange={next => { back(); setTab(next) }} items={[{id:'summary',label:uiText('Summary'),icon:'list'},{id:'changes',label:uiText('Changes'),icon:'git',badge:changed}]} className="!shrink-0 !rounded-none !border-x-0 !border-t-0 !bg-whx-surface !px-2"/>
    {(file || commit?.committed) && <div className="flex min-w-0 shrink-0 items-center gap-3 border-b border-whx-border-soft px-3 py-2"><Button icon="arrow-left" onClick={back}>{uiText('Back to changes')}</Button><span className="truncate font-mono text-whx-caption text-whx-faint">{file ? file.initialTarget.file.path : `${commit?.label} · ${commit?.committed?.from.slice(0,8)} → ${commit?.committed?.to.slice(0,8)}`}</span></div>}
    {error && <p role="alert" className="m-0 shrink-0 border-b border-whx-danger/20 px-4 py-2 text-whx-label text-whx-danger">{error}</p>}
    {loadingFile && <p role="status" className="m-0 shrink-0 px-4 py-2 text-whx-caption text-whx-faint">{uiText('Loading diff…')}</p>}
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {file ? <WorktreeDiffModal key={`${file.initialTarget.repository}:${file.initialTarget.file.path}`} sessionId={sessionId} state={file} embedded onClose={back}/>
        : commit?.committed ? <><GitDiffReview sessionId={sessionId} diff={commit.committed.diff} fragmentOnly emptyText={uiText('No content differences between these commits.')}/>{commit.committed.truncated && <p className="m-0 px-3 py-2 text-whx-caption text-whx-warning">{uiText('Diff limited for display.')}</p>}</>
        : tab === 'summary' ? <section className="min-h-0 flex-1 overflow-auto p-5"><h3 className="!m-0 !text-whx-body !font-semibold">{uiText('Engine summary')}</h3><p className="whitespace-pre-wrap break-words text-whx-label leading-relaxed text-whx-soft">{summary || uiText('The engine did not record a final summary for this run.')}</p>{truncated && <p className="text-whx-caption text-whx-warning">{uiText('Summary limited for display.')}</p>}</section>
        : <div className="min-h-0 flex-1 overflow-auto">{busy ? <p role="status" className="m-0 p-4 text-whx-label text-whx-faint">{uiText('Loading Git changes…')}</p> : <RepositoryChanges repositories={repositories} loadingFile={loadingFile} onFile={(repository,path) => void openFile(repository,path)} onCommit={setCommit}/>}</div>}
    </div>
    <footer className="grid shrink-0 gap-1 border-t border-whx-border-soft bg-whx-surface px-4 py-2 text-whx-caption text-whx-faint"><span>{uiText('Git changes cover the run period and may include concurrent edits.')}</span>{(!baseline || baseline.error) && <span className="text-whx-warning">{baseline?.error || uiText('No initial Git reference. The list shows the current worktree.')}</span>}</footer>
  </ReviewFrame>
}
