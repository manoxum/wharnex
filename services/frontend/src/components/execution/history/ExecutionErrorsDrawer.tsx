import { ToolIntro, ToolMetrics } from '../../presentation/tools'
import { useEffect, useMemo, useState } from 'react'
import type { ExecutionErrorRecord, Session } from '../../../types'
import type { WorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import { api } from '../../../lib/transport/http/api'
import { interfaceLocale, translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { EmptyState, IconButton, PanelHeader } from '../../presentation/workbench'
import { ExecutionProblemFilters } from './diagnostics'

type Filter = 'all' | 'open' | 'resolved'
type ErrorView = ExecutionErrorRecord & { chatTitle: string }

export function ExecutionErrorsDrawer({ chats, currentSession, activeChatId, onClose, onSummary, embedded = false, title = 'Erros de execução' }: {
  chats: WorkspaceChat[]; currentSession: Session; activeChatId: string; onClose: () => void
  onSummary?: (count: number | null) => void; embedded?: boolean; title?: string
}) {
  const [items, setItems] = useState<ErrorView[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const sessionKey = JSON.stringify([...new Map(chats.map((chat) => [chat.sessionId, chat])).values()].map((chat) => [chat.sessionId, chat.title]))
  const activeTitle = chats.find((chat) => chat.id === activeChatId)?.title || uiText('Chat atual')

  useEffect(() => {
    let cancelled = false
    const pairs = JSON.parse(sessionKey) as [string, string][]
    if (!pairs.some(([sessionId]) => sessionId === currentSession.id)) pairs.push([currentSession.id, activeTitle])
    setLoading(true); setLoadError('')
    void Promise.all(pairs.map(async ([sessionId, chatTitle]) => {
      try { return { records: (await api.executionErrors(sessionId)).errors.map((record) => ({ ...record, chatTitle })), failed: false } }
      catch { return { records: [] as ErrorView[], failed: true } }
    })).then((results) => {
      if (cancelled) return
      const next = results.flatMap((result) => result.records).sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at))
      setItems(next)
      const failed = results.filter((result) => result.failed).length
      setLoadError(failed ? formatMessage('Não foi possível carregar {count} sessões do histórico.', { count: failed }) : '')
      setSelected((current) => current && next.some((item) => item.id === current) ? current : next[0]?.id || '')
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [activeTitle, currentSession.id, currentSession.last_execution?.completed_at, sessionKey])

  const totals = useMemo(() => ({ total: items.length, open: items.filter((item) => item.status !== 'resolved').length,
    resolved: items.filter((item) => item.status === 'resolved').length,
    kinds: new Set(items.map((item) => item.failure_kind).filter(Boolean)).size }), [items])
  useEffect(() => { onSummary?.(loading || loadError ? null : totals.total) }, [loading, loadError, totals.total, onSummary])
  const distribution = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) { const kind = item.failure_kind || uiText('não classificado'); counts.set(kind, (counts.get(kind) || 0) + 1) }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [items])
  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return items.filter((item) => (filter === 'all' || item.status === filter) && (!needle || [item.error, item.cause, item.failure_kind, item.request_id, item.root_request_id, item.plan_id, item.chatTitle].join(' ').toLocaleLowerCase().includes(needle)))
  }, [filter, items, query])
  const chosen = visible.find((item) => item.id === selected) || visible[0]

  return <section className="@container @container/errors flex h-full min-h-0 min-w-0 flex-col bg-whx-bg text-whx-text" aria-label={uiText('Histórico estruturado de erros de execução')}>
    {!embedded && <PanelHeader title={uiText(title)} icon="alert" actions={<IconButton label={uiText('Fechar painel')} icon="close" onClick={onClose}/>}/>}
    {!embedded && <ToolIntro eyebrow={uiText('Diagnósticos')} title={uiText('Da falha à resolução.')} description={uiText('Selecione uma ocorrência para consultar a causa, os comandos e a solução aplicada.')}/>}
    {!embedded && <ToolMetrics label={uiText('Resumo de ocorrências')} items={[
      { label: uiText('Total'), value: loading || loadError ? '—' : totals.total, icon: 'list' },
      { label: uiText('Abertas'), value: loading || loadError ? '—' : totals.open, icon: 'alert', tone: 'danger' },
      { label: uiText('Resolvidas'), value: loading || loadError ? '—' : totals.resolved, icon: 'check', tone: 'success' },
      { label: uiText('Tipos'), value: loading || loadError ? '—' : totals.kinds, icon: 'filter' },
    ]}/>}
    <ExecutionProblemFilters filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} totals={totals} distribution={distribution}/>
    {loadError && <div className="border-b border-whx-warning/30 bg-whx-warning/10 px-3 py-2 text-whx-label text-whx-warning" role="status">{loadError}</div>}
    {loading && !items.length ? <Empty text={uiText('A carregar ocorrências…')}/> : !visible.length ? <Empty text={uiText(items.length ? 'Nenhuma ocorrência corresponde aos filtros.' : 'Ainda não existem erros de execução registados.')}/> : <div className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(180px,34%)_minmax(0,1fr)] @max-[620px]/errors:grid-cols-1 @max-[620px]/errors:grid-rows-[minmax(112px,30%)_minmax(0,1fr)]">
      <div className="min-h-0 overflow-auto border-r border-whx-border-soft bg-whx-side @max-[620px]/errors:border-b @max-[620px]/errors:border-r-0" role="list">{visible.map((item) => {
        const resolved = item.status === 'resolved', active = chosen?.id === item.id
        const selection = resolved ? 'shadow-[inset_2px_0_var(--theme-success)]' : 'shadow-[inset_2px_0_var(--theme-danger)]'
        return <button key={item.id} type="button" role="listitem" aria-current={active ? 'true' : undefined} className={`!flex min-h-[76px] !w-full !flex-col !justify-center !gap-1.5 !rounded-none !border-0 !border-b !border-whx-border-soft !px-4 !py-3 text-left transition-colors ${active ? `!bg-whx-selection ${selection}` : '!bg-transparent hover:!bg-whx-hover'}`} onClick={() => setSelected(item.id)}>
          <span className="flex min-w-0 items-center gap-2 text-whx-caption text-whx-faint"><b className={`shrink-0 font-medium ${resolved ? 'text-whx-success' : 'text-whx-danger'}`}>{uiText(resolved ? 'Resolvida' : 'Aberta')}</b><span className="truncate">{item.failure_kind || uiText('não classificado')}</span></span>
          <strong className="truncate text-whx-body font-medium text-whx-text">{item.error || item.cause || uiText('Falha de execução')}</strong>
          <small className="truncate text-whx-caption text-whx-faint">{item.chatTitle} · {formatDate(item.occurred_at)}</small>
        </button>
      })}</div>
      {chosen ? <ErrorDetail item={chosen}/> : null}
    </div>}
  </section>
}

function ErrorDetail({ item }: { item: ErrorView }) {
  const resolved = item.status === 'resolved'
  return <div className="min-h-0 min-w-0 overflow-auto p-4 text-whx-text">
    <div className="flex min-w-0 items-start justify-between gap-3"><div className="grid min-w-0 gap-1"><span className={`w-fit rounded-sm px-1.5 py-0.5 text-whx-caption font-medium ${resolved ? 'bg-whx-success/10 text-whx-success' : 'bg-whx-danger/10 text-whx-danger'}`}>{uiText(resolved ? 'Resolvida' : 'Aberta')}</span><strong className="break-words text-[calc(14px*var(--ui-font-scale))] font-semibold leading-snug">{item.error || uiText('Falha de execução')}</strong><small className="text-whx-label text-whx-faint">{item.chatTitle} · {formatDate(item.occurred_at)}</small></div>{item.status_code !== undefined ? <code className="shrink-0 rounded border border-whx-border-soft bg-whx-side px-1.5 py-1 font-mono text-whx-caption text-whx-soft">exit {item.status_code}</code> : null}</div>
    <dl className="my-3 grid grid-cols-2 border-y border-whx-border-soft @max-[620px]/errors:grid-cols-1"><Meta label={uiText('Tipo')} value={item.failure_kind || uiText('não classificado')}/><Meta label="Request" value={item.request_id}/><Meta label={uiText('Request raiz')} value={item.root_request_id}/><Meta label={uiText('Plano')} value={item.plan_id}/><Meta label={uiText('Etapa')} value={item.stage}/></dl>
    {item.cause && <section className="mb-3 grid min-w-0 gap-1"><h4 className="m-0 text-whx-body font-semibold">{uiText('Causa')}</h4><p className="m-0 break-words text-whx-body leading-relaxed text-whx-soft">{item.cause}</p></section>}
    <section className="grid min-w-0 gap-2"><h4 className="m-0 flex items-center gap-2 text-whx-body font-semibold">{uiText('Logs da ocorrência')} <span className="font-mono text-whx-caption text-whx-faint">{item.logs.length}</span></h4>{item.logs.length ? <div className="grid gap-2">{item.logs.map((log, index) => <article className="grid min-w-0 gap-2 rounded-lg border border-whx-border-soft bg-whx-side p-3" key={`${log.operation_id || log.argv?.join(' ') || log.kind}-${index}`}>
      <header className="flex items-center gap-2"><b className="text-whx-label font-medium">{uiText(log.kind === 'command' ? 'Comando' : log.operation_type || 'Operação interativa')}</b>{log.exit_code !== undefined && <code className="font-mono text-whx-caption text-whx-faint">exit {log.exit_code}</code>}{log.duration_ms && <small className="ml-auto text-whx-caption text-whx-faint">{log.duration_ms} ms</small>}</header>
      {log.argv?.length ? <CodeBlock>{`$ ${log.argv.join(' ')}`}</CodeBlock> : null}{log.cwd && <small className="break-all font-mono text-whx-caption text-whx-faint">{log.cwd}</small>}{log.stderr && <CodeBlock danger>{log.stderr}</CodeBlock>}{log.error && <CodeBlock danger>{log.error}</CodeBlock>}{log.stdout && <CodeBlock>{log.stdout}</CodeBlock>}{log.output && <CodeBlock>{log.output}</CodeBlock>}
    </article>)}</div> : <p className="m-0 text-whx-label text-whx-faint">{uiText('Sem logs específicos anexados.')}</p>}</section>
    {item.gpt_solution && <section className="mt-3 grid min-w-0 gap-1 border-l-2 border-whx-success bg-whx-success/5 p-2"><h4 className="m-0 text-whx-body font-semibold">{uiText('Solução aplicada pelo GPT')}</h4><strong className="text-whx-body">{item.gpt_solution.summary || item.gpt_solution.plan_id}</strong><small className="break-words text-whx-caption text-whx-faint">{item.gpt_solution.request_id} · {item.gpt_solution.plan_id}</small>{item.gpt_solution.commit_message && <CodeBlock>{item.gpt_solution.commit_message}</CodeBlock>}{item.resolved_at && <span className="text-whx-caption text-whx-faint">{uiText('Resolvida em')} {formatDate(item.resolved_at)}</span>}</section>}
  </div>
}

function Empty({ text }: { text: string }) { return <div className="grid min-h-0 flex-1 place-items-center"><EmptyState icon="alert" title={text}/></div> }

function CodeBlock({ children, danger = false }: { children: string; danger?: boolean }) { return <pre className={`m-0 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-whx-border-soft bg-whx-bg p-3 font-mono text-whx-label leading-relaxed ${danger ? 'text-whx-danger' : 'text-whx-soft'}`}>{children}</pre> }
function Meta({ label, value }: { label: string; value?: string }) { return value ? <div className="min-w-0 border-b border-r border-whx-border-soft px-2 py-1.5 last:border-r-0"><dt className="text-whx-caption text-whx-faint">{label}</dt><dd className="m-0 truncate font-mono text-whx-label text-whx-soft" title={value}>{value}</dd></div> : null }
function formatDate(value?: string) { if (!value) return '—'; const date = new Date(value); const locale = { en: 'en-US', pt: 'pt-PT', fr: 'fr-FR' }[interfaceLocale()]; return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date) }
