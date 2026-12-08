import { translate as uiText, formatMessage } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button, Input } from '../../../presentation/workbench'
import { useMemo, useState } from 'react'
import { ContentSkeleton } from '../../../presentation/chrome/Skeleton'
type DockerLogLevel = 'error' | 'warning' | 'success' | 'debug' | 'info'
type DockerLogFilter = 'all' | 'error' | 'warning'
type DockerLogLine = { level: DockerLogLevel; timestamp: string; message: string }
const DOCKER_ANSI_ESCAPE_PATTERN = new RegExp(`${String.fromCharCode(27)}\\[[0-?]*[ -/]*[@-~]`, 'g')

export function DockerLogsView({ logs, logsLoading, onRefresh }: { logs: string; logsLoading: boolean; onRefresh: () => void }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<DockerLogFilter>('all')
  const lines = useMemo(() => parseDockerLogLines(logs), [logs])
  const counts = useMemo(() => lines.reduce<Record<DockerLogLevel, number>>((current, line) => {
    current[line.level] += 1
    return current
  }, { error: 0, warning: 0, success: 0, debug: 0, info: 0 }), [lines])
  const visibleLines = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return lines.filter((line) => (filter === 'all' || line.level === filter) && (!needle || `${line.timestamp} ${line.message}`.toLocaleLowerCase().includes(needle)))
  }, [filter, lines, query])

  return <section className="flex min-h-0 flex-1 flex-col overflow-hidden" aria-label={uiText("Container logs")}>
    <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-whx-border bg-whx-surface px-3 py-2">
      <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-whx-accent-soft text-whx-accent"><Icon name="terminal" size={18}/></span>
      <div className="mr-auto min-w-0"><h3 className="m-0 text-whx-label font-semibold text-whx-text">{uiText("Container logs")}</h3><p className="m-0 mt-1 text-whx-caption text-whx-faint">{formatMessage("Últimas 300 linhas · {count} visíveis", { count: `${visibleLines.length} / ${lines.length}` })}</p></div>
      <Input type="search" aria-label={uiText("Search container logs")} placeholder={uiText("Search logs…")} value={query} onChange={event => setQuery(event.target.value)} className="!h-8 !min-w-36 !max-w-xs !flex-[1_1_180px]"/>
      <div className="flex flex-wrap gap-2 [&>button]:min-h-7 [&>button]:rounded-md [&>button]:border [&>button]:px-3 [&>button]:text-whx-label [&>button]:font-medium [&>button>span]:ml-2 [&>button>span]:font-mono">
        <button type="button" className={filter === 'all' ? 'active border-whx-accent bg-whx-accent-soft text-whx-accent' : 'border-whx-border bg-whx-surface text-whx-soft'} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{uiText('Todos')} <span>{lines.length}</span></button>
        <button type="button" className={`level-error border-whx-danger/40 text-whx-danger ${filter === 'error' ? 'active bg-whx-danger/15' : 'bg-whx-danger/5'}`} aria-pressed={filter === 'error'} onClick={() => setFilter('error')}>{uiText('Erros')} <span>{counts.error}</span></button>
        <button type="button" className={`level-warning border-whx-warning/40 text-whx-warning ${filter === 'warning' ? 'active bg-whx-warning/15' : 'bg-whx-warning/5'}`} aria-pressed={filter === 'warning'} onClick={() => setFilter('warning')}>{uiText('Avisos')} <span>{counts.warning}</span></button>
      </div>
      <Button icon="refresh" onClick={onRefresh} disabled={logsLoading}>{uiText('Atualizar')}</Button>
    </header>
    <div role="log" aria-live="off" tabIndex={0} className="min-h-0 flex-1 overflow-auto bg-whx-bg py-3 font-mono text-[calc(12px*var(--ui-font-scale))] leading-5 text-whx-soft [scrollbar-width:thin] focus-visible:outline-whx-focus" aria-label={uiText("Linhas dos logs")}>
      {logsLoading && !logs ? <ContentSkeleton label={uiText("A carregar logs do container")} rows={5} compact/> : null}
      {!logsLoading && !lines.length ? <div className="px-5 py-8 text-whx-faint">{uiText("Sem logs disponíveis.")}</div> : null}
      {lines.length > 0 && !visibleLines.length ? <div className="px-5 py-8 text-whx-faint">{uiText("Nenhuma linha corresponde a este filtro.")}</div> : null}
      {visibleLines.map((line, index) => <div className={`level-${line.level} flex min-w-0 gap-2 border-l-2 px-3 py-0.5 ${line.level === 'error' ? 'border-whx-danger bg-whx-danger/10 text-whx-danger' : line.level === 'warning' ? 'border-whx-warning bg-whx-warning/5 text-whx-warning' : line.level === 'success' ? 'border-transparent text-whx-running' : 'border-transparent text-whx-soft'}`} key={`${line.timestamp}-${index}`}>
        {line.timestamp && <span className="shrink-0 text-whx-faint">{line.timestamp}</span>}
        <span className={`w-14 shrink-0 font-semibold ${line.level === 'info' ? 'text-whx-info' : ''}`}>[{dockerLogLevelLabel(line.level)}]</span>
        <span className="min-w-0 flex-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{line.message || ' '}</span>
      </div>)}
    </div>
  </section>
}

function parseDockerLogLines(content: string): DockerLogLine[] {
  return content.split(/\r?\n/).map((rawLine) => rawLine.replace(DOCKER_ANSI_ESCAPE_PATTERN, '').trimEnd()).filter(Boolean).map((rawLine) => {
    const match = rawLine.match(/^(\d{4}-\d{2}-\d{2}T\S+)\s+(.*)$/)
    const message = match?.[2] ?? rawLine
    return { level: dockerLogLevel(message), timestamp: match ? dockerLogTimestamp(match[1]) : '', message }
  })
}

function dockerLogLevel(message: string): DockerLogLevel {
  const value = message.toLocaleLowerCase()
  if (/\b(err|error|erro|fatal|panic|exception|failed|failure|falha|falhou|critical|critico|crítico|segfault|oom|out of memory)\b/.test(value)) return 'error'
  if (/\b(warn|warning|aviso|atencao|atenção|deprecated|deprecation|retry|timeout|timed out|slow|unhealthy)\b/.test(value)) return 'warning'
  if (/\b(ready|pronto|started|iniciado|listening|healthy|connected|ligado|success|successful|completed|concluido|concluído)\b/.test(value)) return 'success'
  if (/\b(debug|trace)\b/.test(value)) return 'debug'
  return 'info'
}

function dockerLogTimestamp(value: string) {
  const match = value.match(/T(\d{2}:\d{2}:\d{2})/)
  return match?.[1] ?? value
}

function dockerLogLevelLabel(level: DockerLogLevel) {
  if (level === 'error') return uiText('Erro')
  if (level === 'warning') return uiText('Aviso')
  if (level === 'success') return 'OK'
  if (level === 'debug') return 'Debug'
  return 'Info'
}
