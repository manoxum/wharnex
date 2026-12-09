import { translate as uiText, interfaceLocale, formatMessage } from '../../../lib/workspace/localization'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GitBranch, GitCommitDetail, GitOverview } from '../../../types'
import { api } from '../../../lib/transport/http/api'
import { buildGitGraphRows, type GitGraphRow } from '../../../lib/git/workflow/gitGraph'
import { Icon } from '../../presentation/chrome/Icon'
import { InternalWindow } from '../../workspace/window/InternalWindow'
import { GitDiffReview } from '../review/GitDiffReview'
import { GitHistoryBranchFilter, type GitHistoryScope } from './filters'

export function HistorySection({ sessionId, repository, repositoryLabel: scopeLabel, branches }: { sessionId: string; repository: string; repositoryLabel?: string; branches: GitOverview['branches'] }) {
  const [mode, setMode] = useState<GitHistoryScope>('current')
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set())
  const [history, setHistory] = useState<GitOverview['commits']>([])
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<GitCommitDetail | null>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const generation = useRef(0)
  const refsKey = Array.from(selectedRefs).sort().join('\u0000')

  const loadPage = useCallback(async (reset: boolean) => {
    if (loading || (!reset && !hasMore)) return
    const requestedGeneration = generation.current
    setLoading(true); setError('')
    try {
      const next = await api.gitHistoryPage(sessionId, mode === 'selected' ? Array.from(selectedRefs) : [], mode === 'all', reset ? 0 : offset, 50, repository)
      if (generation.current !== requestedGeneration) return
      setHistory((current) => reset ? next.commits : [...current, ...next.commits])
      setOffset(next.next_offset); setHasMore(next.has_more)
    } catch (cause) {
      if (generation.current === requestedGeneration) setError(cause instanceof Error ? cause.message : String(cause))
    } finally { if (generation.current === requestedGeneration) setLoading(false) }
  }, [sessionId, repository, mode, refsKey, offset, hasMore, loading])

  useEffect(() => {
    let active = true
    generation.current += 1
    setHistory([]); setOffset(0); setHasMore(true); setDetail(null); setLoading(true)
    void api.gitHistoryPage(sessionId, mode === 'selected' ? Array.from(selectedRefs) : [], mode === 'all', 0, 50, repository)
      .then((next) => { if (active) { setHistory(next.commits); setOffset(next.next_offset); setHasMore(next.has_more); setError('') } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : String(cause)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false; generation.current += 1 }
  }, [sessionId, repository, mode, refsKey])

  useEffect(() => {
    const node = sentinel.current
    if (!node || !hasMore || history.length === 0 || loading) return
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) void loadPage(false) }, { rootMargin: '180px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasMore, history.length, loading, loadPage])

  async function openCommit(sha: string) { try { setDetail(await api.gitHistoryCommit(sessionId, sha, repository)) } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) } }

  const rows = buildGitGraphRows(history)
  const refsBySHA = new Map<string, GitBranch[]>()
  for (const branch of branches) refsBySHA.set(branch.commit_sha, [...(refsBySHA.get(branch.commit_sha) || []), branch])
  return <section className="git-history-section @container/history grid min-w-0 content-start gap-3 p-4">
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-whx-border-soft pb-3"><div className="flex min-w-0 items-baseline gap-2"><strong className="text-whx-label font-medium text-whx-soft">{uiText('Histórico de commits')}</strong>{scopeLabel && <span className="truncate text-whx-caption text-whx-faint">{scopeLabel}</span>}<span className="font-mono text-whx-caption text-whx-faint">{history.length}{hasMore ? '+' : ''}</span></div><GitHistoryBranchFilter branches={branches} mode={mode} selected={selectedRefs} onChange={(next, refs) => { setSelectedRefs(new Set(refs)); setMode(next) }}/></header>
    {error && <p className="git-notice warning-card">{error}</p>}
    {!loading && history.length === 0 && <p className="git-empty inline">{uiText("Sem commits para o âmbito selecionado.")}</p>}
    <ul className="m-0 grid min-w-0 list-none gap-0 p-0">{rows.map((row) => <li key={row.commit.sha} className="git-history-row !grid !min-h-[52px] hover:!bg-whx-hover !grid-cols-[28px_minmax(0,1fr)_auto] !items-center !gap-x-2 !gap-y-0 !px-2 !py-0 [&+li]:shadow-[inset_0_1px_0_var(--theme-border-soft)] @max-[520px]/history:[&>.git-commit-graph]:row-span-2 @max-[520px]/history:!grid-cols-[28px_minmax(0,1fr)]">
      <CommitGraph row={row}/>
      <button type="button" className="!grid !min-w-0 !gap-1 !border-0 !bg-transparent !px-0 !py-2 !text-left focus-visible:!outline-whx-focus" onClick={() => void openCommit(row.commit.sha)}>
        <div className="flex min-w-0 flex-wrap items-center gap-2"><span className="git-commit-subject min-w-0 !truncate !text-whx-label !font-medium !text-whx-text">{row.commit.subject}</span>{(refsBySHA.get(row.commit.sha) || []).slice(0, 3).map((branch) => <span key={branch.name} className={`git-ref-badge ${branch.current ? 'current' : ''}`}>{branch.current && <Icon name="git" size={10}/>} {branch.name}</span>)}</div>
        <div className="flex flex-wrap gap-3 text-whx-caption text-whx-faint"><span>{row.commit.author_name}</span><time dateTime={row.commit.committed_at}>{formatCommitDate(row.commit.committed_at)}</time></div>
      </button>
      <div className="git-history-tail grid justify-items-end gap-2 py-2 @max-[520px]/history:col-start-2 @max-[520px]/history:flex @max-[520px]/history:justify-between [&_.git-commit-meta]:!text-whx-caption [&_code]:!text-whx-caption [&_.git-line-stats]:!text-whx-caption">
        <span className="git-commit-meta"><code>{row.commit.short_sha}</code>{row.commit.wharnex && <span className="git-commit-tag" title={uiText("Originado por uma alteração do Wharnex")}>WHX</span>}{row.commit.merge && <span className="git-commit-tag">merge</span>}{!row.commit.pushed && <span className="git-commit-tag local">{uiText("local")}</span>}</span>
        <button type="button" className="git-file-diff-action git-line-stats" aria-label={formatMessage('Abrir diff do commit {sha}', { sha: row.commit.short_sha })} onClick={() => void openCommit(row.commit.sha)}><b>+{row.commit.additions || 0}</b><i>−{row.commit.deletions || 0}</i></button>
      </div>
    </li>)}</ul>
    <div ref={sentinel} className="git-history-sentinel" aria-hidden="true">{uiText(loading ? 'A carregar mais…' : hasMore ? '' : history.length ? 'Fim do histórico' : '')}</div>
    {detail && <HistoryCommitDetailModal sessionId={sessionId} detail={detail} onClose={() => setDetail(null)}/>}
  </section>
}

function HistoryCommitDetailModal({ sessionId, detail, onClose }: { sessionId: string; detail: GitCommitDetail; onClose: () => void }) {
  const commit = detail.commit
  return createPortal(<InternalWindow title={`Commit ${commit.short_sha}`} onClose={onClose} layerClassName="git-diff-backdrop">
    <div className="git-diff-modal git-commit-detail-modal git-history-commit-modal" role="dialog" aria-modal="false" aria-label={`Commit ${commit.short_sha}`}>
      <header className="git-history-commit-header">
        <div className="git-history-commit-heading">
          <span className="git-history-commit-icon"><Icon name="git" size={15}/></span>
          <div className="git-history-commit-copy">
            <span className="git-history-commit-eyebrow"><span className="panel-kicker">{uiText("Histórico Git")}</span><code>{commit.short_sha}</code></span>
            <strong>{commit.subject}</strong>
            <span className="git-history-commit-byline"><span>{commit.author_name}</span><time dateTime={commit.committed_at}>{formatCommitDate(commit.committed_at)}</time></span>
          </div>
        </div>
        <div className="git-history-commit-actions">
          <div className="git-history-commit-stats" role="group" aria-label={uiText("Resumo do commit")}>
            <span className="git-history-commit-stat additions"><b>+{commit.additions || 0}</b><small>{uiText("adições")}</small></span>
            <span className="git-history-commit-stat deletions"><b>−{commit.deletions || 0}</b><small>{uiText("remoções")}</small></span>
            <span className="git-history-commit-stat files"><b>{commit.files_changed || 0}</b><small>{uiText("ficheiro(s)")}</small></span>
          </div>
          <button type="button" className="agent-drawer-icon git-history-commit-close" onClick={onClose} aria-label={uiText("Fechar detalhes")}><Icon name="close" size={13}/></button>
        </div>
      </header>
      <details className="git-commit-detail-disclosure git-history-commit-disclosure">
        <summary><span>{uiText("Detalhes do commit")}</span><code>{commit.short_sha}</code></summary>
        <div className="git-commit-detail-meta">
          <span><strong>SHA</strong><code>{commit.sha}</code></span>
          <span><strong>{uiText("Autor")}</strong>{commit.author_name} &lt;{commit.author_email}&gt;</span>
          <span><strong>{uiText("Data")}</strong><time dateTime={commit.committed_at}>{formatCommitDate(commit.committed_at)}</time></span>
          <span><strong>{uiText("Pais")}</strong><code>{commit.parents.length ? commit.parents.join(', ') : uiText('commit inicial')}</code></span>
          {commit.request_id && <span><strong>{uiText("Request")}</strong><code>{commit.request_id}</code></span>}
          {commit.plan_id && <span><strong>{uiText("Plano")}</strong><code>{commit.plan_id}</code></span>}
        </div>
        {(commit.body || commit.subject) && <pre className="git-commit-message-inline">{commit.body ? `${commit.subject}\n\n${commit.body}` : commit.subject}</pre>}
      </details>
      <GitDiffReview sessionId={sessionId} diff={detail.diff} emptyText={uiText('Este commit não contém alterações de ficheiros.')}/>
      {detail.diff_truncated && <p className="git-hint">{uiText("O diff foi truncado apenas para apresentação.")}</p>}
    </div>
  </InternalWindow>, document.body)
}

function CommitGraph({ row }: { row: GitGraphRow }) {
  const laneWidth = 14
  const padding = 7
  const width = Math.max(row.before.length, row.after.length, 1) * laneWidth + padding * 2
  const x = (lane: number) => padding + lane * laneWidth + laneWidth / 2
  const color = (tone: number) => `var(--git-lane-${tone})`
  return <div className="git-commit-graph" style={{ width }} aria-hidden="true">
    <svg className="git-commit-graph-lines" viewBox={`0 0 ${width} 34`} preserveAspectRatio="none" focusable="false">
      {row.before.map((lane, index) => {
        if (index === row.lane) return null
        const target = row.after.findIndex((next) => next.sha === lane.sha)
        if (target < 0) return null
        return <path key={`carry-${lane.sha}-${index}`} d={`M ${x(index)} 0 C ${x(index)} 10, ${x(target)} 24, ${x(target)} 34`} stroke={color(lane.tone)}/>
      })}
      <path d={`M ${x(row.lane)} 0 L ${x(row.lane)} 17`} stroke={color(row.tone)}/>
      {row.parentLanes.map((parentLane, index) => <path key={`parent-${index}`} d={`M ${x(row.lane)} 17 C ${x(row.lane)} 22, ${x(parentLane)} 25, ${x(parentLane)} 34`} stroke={color(index === 0 ? row.tone : row.after[parentLane]?.tone ?? row.tone)}/>)}
    </svg>
    <span className="git-graph-node" style={{ left: x(row.lane), borderColor: color(row.tone) }}/>
  </div>
}

function formatCommitDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(interfaceLocale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
}
