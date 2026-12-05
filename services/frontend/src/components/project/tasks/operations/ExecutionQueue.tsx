import { translate as uiText, formatMessage, interfaceLocale } from '../../../../lib/workspace/localization'
import { useEffect, useState } from 'react'
import type { ExecutionFIFOItem } from '../../../../lib/execution/history/executionQueueView'
import { api } from '../../../../lib/transport/http/api'
import { Icon } from '../../../presentation/chrome/Icon'
import { Field, Select, StatusBadge } from '../../../presentation/workbench'

export function ExecutionQueue({ items, onError }: { items: ExecutionFIFOItem[]; onError?: (message: string) => void }) {
  const [concurrency, setConcurrency] = useState<number>()
  const [max, setMax] = useState(1)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let alive = true
    api.executionConcurrency().then((value) => { if (alive) { setConcurrency(value.concurrency); setMax(value.max) } }).catch(() => undefined)
    return () => { alive = false }
  }, [])
  async function apply(next: number) {
    if (busy) return
    setBusy(true)
    try { const value = await api.updateExecutionConcurrency(next); setConcurrency(value.concurrency); setMax(value.max) }
    catch (error) { onError?.(error instanceof Error ? error.message : uiText('Não foi possível alterar a concorrência')) }
    finally { setBusy(false) }
  }
  const running = items.filter((item) => item.status === 'running' || item.status === 'submitting').length
  return <section className="grid min-w-0 gap-2 @min-[680px]/tasks:grid-cols-[auto_minmax(0,1fr)] @min-[680px]/tasks:items-center rounded-lg border border-whx-border-soft bg-whx-surface p-2.5 text-whx-label" aria-label={uiText("Execução FIFO integrada")}>
    <details className="group">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-md px-2 font-semibold text-whx-text hover:bg-whx-hover focus-visible:outline-whx-accent [&::-webkit-details-marker]:hidden"><Icon name="list" size={15}/><span className="flex-1">{uiText("Motor de execução · FIFO")}</span><Icon name="chevron-right" size={13}/></summary>
      <div className="grid gap-3 px-2 pb-3 pt-2">
        <p className="!m-0 !text-whx-caption !leading-relaxed !text-whx-faint">{uiText("As operações respeitam a ordem da fila. Cada execução Protected reserva o seu próprio clone.")}</p>
        {concurrency !== undefined && <Field label={uiText("Execuções simultâneas")} description={formatMessage('Limite por projeto · máximo {max}', { max })}><Select aria-label={uiText("Execuções simultâneas por projeto")} value={concurrency} disabled={busy} onChange={(event) => void apply(Number(event.target.value))}>{Array.from({ length: max }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value}</option>)}</Select></Field>}
      </div>
    </details>
    {!running && <div className="@min-[680px]/tasks:flex @min-[680px]/tasks:items-center @min-[680px]/tasks:justify-end @min-[680px]/tasks:gap-3 @min-[680px]/tasks:border-0 @min-[680px]/tasks:bg-transparent @min-[680px]/tasks:p-0 grid justify-items-center gap-1.5 rounded-md border border-dashed border-whx-border-soft bg-whx-bg px-3 py-4 text-center text-whx-faint" role="status">
      <Icon name="terminal" size={17}/>
      <strong className="text-whx-label text-whx-soft">0 {uiText('Em execução').toLocaleLowerCase(interfaceLocale())}</strong>
      {!items.length && <span className="text-whx-caption">{uiText("Sem execuções ativas ou recentes. A próxima entrada FIFO aparecerá aqui.")}</span>}
    </div>}
    {items.length > 0 && <ol className="@min-[680px]/tasks:col-span-2 m-0 grid list-none gap-1.5 p-0">{items.map((item) => <QueueEntry key={item.key} item={item}/>)}</ol>}
  </section>
}
function QueueEntry({ item }: { item: ExecutionFIFOItem }) {
  const date = new Date(item.completedAt || item.addedAt)
  const state = item.status === 'running' ? 'Em execução' : item.status === 'submitting' ? 'A iniciar' : item.status === 'queued' ? 'Na fila' : item.status === 'completed' ? 'Concluída' : 'Com erro'
  return <li className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-whx-border-soft bg-whx-bg p-2.5">
    <Icon name={item.status === 'completed' ? 'check' : item.status === 'failed' ? 'alert' : 'terminal'} size={15}/>
    <span className="min-w-0 flex-1"><strong className="block truncate text-whx-label font-medium text-whx-text">{item.chatTitle}</strong><small className="mt-1 block truncate font-mono text-whx-caption text-whx-faint" title={item.planId}>{item.planId}</small>{Number.isFinite(date.getTime()) && <time className="mt-1 block text-whx-caption text-whx-faint" dateTime={date.toISOString()} title={date.toLocaleString(interfaceLocale())}>{date.toLocaleTimeString(interfaceLocale(), { hour: '2-digit', minute: '2-digit' })}</time>}</span>
    <StatusBadge tone={item.status === 'failed' ? 'danger' : item.status === 'completed' ? 'success' : item.status === 'queued' ? 'neutral' : 'info'}>{uiText(state)}</StatusBadge>{item.status === 'queued' && <span className="font-mono text-whx-caption text-whx-faint">#{String(item.position || 1).padStart(2, '0')}</span>}
  </li>
}
