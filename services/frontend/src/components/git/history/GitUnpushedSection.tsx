import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { Button } from '../../presentation/workbench'
import { UnpushedCommitList, UnpushedEmptyState } from './unpushed'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GitBranch, GitCommitDetail, GitOverview, GitRemote, GitUnpushedOverview } from '../../../types'
import { api, APIError } from '../../../lib/transport/http/api'
import { Icon } from '../../presentation/chrome/Icon'
import { InternalWindow } from '../../workspace/window/InternalWindow'
import { GitDiffReview } from '../review/GitDiffReview'
import { ContentSkeleton } from '../../presentation/chrome/Skeleton'

export function GitUnpushedSection({ sessionId, repository, repositoryLabel, activeBranch, remotes, disabled, fillContainer = false, onFullPush, onSelectedPush, latestCommit, onWorking, onHistory }: {
  latestCommit?: GitOverview['commits'][number]
  onWorking?: () => void
  onHistory?: () => void
  sessionId: string
  repository: string
  repositoryLabel?: string
  activeBranch?: GitBranch
  remotes: GitRemote[]
  disabled: boolean
  fillContainer?: boolean
  onFullPush: (remote: string, branch: string, setUpstream: boolean) => Promise<void>
  onSelectedPush: (commitSHAs: string[]) => Promise<void>
}) {
  const [overview, setOverview] = useState<GitUnpushedOverview | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [detail, setDetail] = useState<GitCommitDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionBusy, setActionBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    setSelected(new Set())
    setDetail(null)
    api.gitUnpushed(sessionId, repository)
      .then((next) => { if (alive) setOverview({ ...next, commits: Array.isArray(next.commits) ? next.commits : [] }) })
      .catch((cause) => { if (alive) setError(messageOf(cause)) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [sessionId, repository, activeBranch?.commit_sha, activeBranch?.ahead, activeBranch?.upstream])

  const oldestFirst = useMemo(() => [...(overview?.commits || [])].reverse(), [overview?.commits])
  const defaultRemote = overview?.remote || remotes[0]?.name || ''
  const branch = overview?.branch || activeBranch?.name || ''
  const canPushSelected = overview?.has_upstream === true

  function toggleCommit(sha: string, checked: boolean) {
    const index = oldestFirst.findIndex((commit) => commit.sha === sha)
    if (index < 0) return
    const count = checked ? index + 1 : index
    setSelected(new Set(oldestFirst.slice(0, count).map((commit) => commit.sha)))
  }

  async function run(action: () => Promise<void>) {
    setActionBusy(true)
    setError('')
    try {
      await action()
      const next = await api.gitUnpushed(sessionId, repository)
      setOverview({ ...next, commits: Array.isArray(next.commits) ? next.commits : [] })
      setSelected(new Set())
      setDetail(null)
    } catch (cause) {
      setError(messageOf(cause))
    } finally {
      setActionBusy(false)
    }
  }

  async function openDetail(sha: string) {
    setError('')
    try {
      setDetail(await api.gitUnpushedCommit(sessionId, sha, repository))
    } catch (cause) {
      setError(messageOf(cause))
    }
  }

  const blocked = disabled || loading || actionBusy
  if (!loading && !error && overview && overview.commits.length === 0) return <UnpushedEmptyState overview={overview} latest={latestCommit} onWorking={onWorking} onHistory={onHistory}/>
  return <section className={`flex min-h-0 min-w-0 flex-col overflow-hidden bg-whx-surface ${fillContainer ? '!flex !min-h-0 !min-w-0 !flex-1 !flex-col !overflow-hidden' : ''}`}>
    <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-whx-border-soft px-3 py-2">
      <Icon name="git" size={14}/>
      <div className="min-w-0 flex-1"><h3 className="!m-0 !text-whx-label !font-medium">{uiText('Commits por publicar')} <span className="ml-1 text-whx-faint">{overview?.commits.length || 0}</span></h3><p className="!m-0 truncate !text-whx-caption !text-whx-faint" title={overview?.upstream}>{branch || 'HEAD'}{repositoryLabel ? ` · ${repositoryLabel}` : ''}{overview?.upstream ? ` → ${overview.upstream}` : ''}</p></div>
      {canPushSelected && <Button className="!min-h-7 !px-2 !py-1 !text-whx-caption" icon="arrow-up" disabled={blocked || selected.size === 0} onClick={() => void run(() => onSelectedPush(oldestFirst.filter(commit => selected.has(commit.sha)).map(commit => commit.sha)))}>{formatMessage('Push selecionado ({count})', { count: selected.size })}</Button>}
      <Button className="!min-h-7 !px-2 !py-1 !text-whx-caption" icon="arrow-up" disabled={blocked || !branch || !defaultRemote} onClick={() => void run(() => onFullPush(defaultRemote, branch, !overview?.has_upstream))}>{uiText('Push completo')}</Button>
    </header>
    {error && <p className="m-2 rounded bg-whx-danger/10 px-2 py-1 text-whx-caption text-whx-danger" role="alert">{error}</p>}
    {loading && <ContentSkeleton label={uiText('A comparar branch local com a origem')} rows={2} compact/>}
    {!loading && overview && !overview.has_upstream && overview.commits.length > 0 && <p className="m-0 px-3 py-2 text-whx-caption text-whx-faint">{uiText('Sem upstream, estes são os commits locais que ainda não aparecem em nenhuma referência remota. O push completo publica a branch e configura a origem.')}</p>}
    {!loading && overview && overview.commits.length > 0 && <>
      <p className="!m-0 shrink-0 px-3 py-1.5 !text-whx-caption !text-whx-faint">{uiText(canPushSelected ? 'Selecione um prefixo contínuo desde o commit mais antigo.' : 'Configure um upstream para ativar o push seletivo.')}</p>
      <UnpushedCommitList commits={overview.commits} selected={selected} blocked={blocked} canSelect={canPushSelected} fill={fillContainer} onToggle={toggleCommit} onOpen={sha => void openDetail(sha)}/>
    </>}

    {detail && <CommitDetailModal sessionId={sessionId} detail={detail} onClose={() => setDetail(null)}/>}
  </section>
}

function CommitDetailModal({ sessionId, detail, onClose }: { sessionId: string; detail: GitCommitDetail; onClose: () => void }) {
  const commit = detail.commit
  return createPortal(<InternalWindow title={`Commit ${commit.short_sha}`} onClose={onClose} layerClassName="git-diff-backdrop">
    <div className="git-diff-modal git-commit-detail-modal" role="dialog" aria-modal="false" aria-label={`Commit ${commit.short_sha}`}>
      <header>
        <div><span className="panel-kicker">Commit local</span><strong>{commit.subject}</strong><small>+{commit.additions || 0} −{commit.deletions || 0} · {commit.files_changed || 0} ficheiro(s)</small></div>
        <button type="button" className="agent-drawer-icon" onClick={onClose} aria-label="Fechar detalhes"><Icon name="close" size={13}/></button>
      </header>
      <details className="git-commit-detail-disclosure">
        <summary><span>Metadados do commit</span><code>{commit.short_sha}</code></summary>
        <div className="git-commit-detail-meta">
          <span><strong>SHA</strong><code>{commit.sha}</code></span>
          <span><strong>Autor</strong>{commit.author_name} &lt;{commit.author_email}&gt;</span>
          <span><strong>Data</strong><time dateTime={commit.committed_at}>{formatDate(commit.committed_at, true)}</time></span>
          <span><strong>Pais</strong><code>{commit.parents.length ? commit.parents.join(', ') : 'commit inicial'}</code></span>
          {commit.request_id && <span><strong>Request</strong><code>{commit.request_id}</code></span>}
          {commit.plan_id && <span><strong>Plano</strong><code>{commit.plan_id}</code></span>}
        </div>
        {(commit.body || commit.subject) && <pre className="git-commit-message-inline">{commit.body ? `${commit.subject}\n\n${commit.body}` : commit.subject}</pre>}
      </details>
      <GitDiffReview sessionId={sessionId} diff={detail.diff} emptyText="Este commit não contém alterações de ficheiros."/>
      {detail.diff_truncated && <p className="git-hint">O diff foi truncado apenas para apresentação.</p>}
    </div>
  </InternalWindow>, document.body)
}

function formatDate(value: string, full = false) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('pt-PT', full
    ? { dateStyle: 'medium', timeStyle: 'medium' }
    : { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
}

function messageOf(error: unknown) {
  return error instanceof APIError ? error.message : error instanceof Error ? error.message : String(error)
}
