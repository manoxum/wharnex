import { formatBytes } from '../../../../lib/desktop/bridge/desktop'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button, EmptyState, StatusBadge } from '../../../presentation/workbench'
import { itemType, type ContextSelection, type InventoryItem } from './inventoryModel'

const columns = 'grid grid-cols-[4px_minmax(12rem,1fr)_3.5rem_5rem_6rem_6rem_minmax(10rem,auto)] items-center gap-3 px-3'
const impactStyles = {
  none: 'bg-whx-border',
  low: 'bg-whx-success',
  medium: 'bg-whx-warning',
  high: 'bg-whx-danger',
}

export function ContextInventory({ items, totalBytes, configuring, onSelection, folders }: {
  items: InventoryItem[]; totalBytes: number; configuring: boolean; folders: boolean
  onSelection?: (selection: ContextSelection) => void
}) {
  if (!items.length) return <EmptyState compact icon={folders ? 'folder' : 'file'} title="Nenhum item encontrado" description="Ajuste o filtro ou a pesquisa para ampliar os resultados."/>
  return <div className="max-h-[min(360px,42vh)] overflow-auto rounded-lg border border-whx-border-soft bg-whx-bg focus-visible:outline-whx-focus" tabIndex={0} role="region" aria-label="Inventário do contexto">
    <div className="min-w-[49rem]">
      <div className={`${columns} border-b border-whx-border-soft bg-whx-raised py-2 text-whx-caption font-semibold text-whx-faint`} aria-hidden="true">
        <span/><span>Nome</span><span>Tipo</span><span>Tamanho</span><span>Criado</span><span>Atualizado</span><span>Contexto</span>
      </div>
      <div className="divide-y divide-whx-border-soft" role="list" aria-label={folders ? 'Pastas do contexto' : 'Ficheiros do contexto'}>
        {items.map((entry) => <InventoryRow key={`${entry.status}:${entry.path}`} entry={entry} totalBytes={totalBytes} configuring={configuring} onSelection={onSelection}/>)}
      </div>
    </div>
  </div>
}

function InventoryRow({ entry, totalBytes, configuring, onSelection }: {
  entry: InventoryItem; totalBytes: number; configuring: boolean; onSelection?: (selection: ContextSelection) => void
}) {
  const excluded = entry.status === 'excluded'
  const partial = entry.status === 'partial'
  const action = excluded ? 'include' : 'exclude'
  const actionLabel = excluded ? 'Incluir' : 'Excluir'
  const detail = entry.kind === 'directory'
    ? `${entry.includedFiles || 0} incluídos · ${entry.excludedItems || 0} excluídos${entry.reason ? ` · ${entry.reason}` : ''}`
    : excluded ? `${entry.reason || 'excluído'}${entry.rule ? ` · ${entry.rule}` : ''}` : entry.path.split('/').slice(0, -1).join('/') || 'raiz do projeto'
  return <div className={`${columns} min-h-11 py-1.5 text-whx-caption text-whx-soft hover:bg-whx-hover`} role="listitem">
    <span className={`h-6 rounded-full ${impactStyles[sizeImpact(entry.size || 0, totalBytes)]}`} title={`Impacto no contexto: ${formatBytes(entry.size || 0)}`}/>
    <div className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-whx-faint"><Icon name={entry.kind === 'directory' ? 'folder' : 'file'} size={15}/></span>
      <div className="grid min-w-0"><code className="truncate text-whx-label text-whx-text" title={entry.path}>{entry.path}</code><small className="truncate text-whx-caption text-whx-faint" title={detail}>{detail}</small></div>
    </div>
    <span className="truncate rounded bg-whx-muted px-1.5 py-0.5 text-center" title={itemType(entry)}>{itemType(entry)}</span>
    <span className="font-mono">{entry.size ? formatBytes(entry.size) : '—'}</span>
    <time dateTime={entry.created_at}>{formatDate(entry.created_at)}</time>
    <time dateTime={entry.modified_at}>{formatDate(entry.modified_at)}</time>
    <span className="flex items-center justify-between gap-2">
      <StatusBadge tone={excluded ? 'neutral' : partial ? 'warning' : 'success'} icon={excluded ? 'close' : partial ? 'alert' : 'check'}>{excluded ? 'Fora' : partial ? 'Parcial' : 'Incluído'}</StatusBadge>
      {entry.configurable !== false && onSelection ? <Button icon={excluded ? 'plus' : 'close'} disabled={configuring} title={`${actionLabel} ${entry.path}`} onClick={() => onSelection({ path: entry.path, kind: entry.kind, action })} className="!min-h-7 !px-2">{configuring ? 'A aplicar…' : actionLabel}</Button> : <span className="px-2 text-whx-faint" title="Esta decisão é protegida e não pode ser alterada"><Icon name="shield" size={14}/></span>}
    </span>
  </div>
}

export function ContextImpactLegend() {
  return <span className="inline-flex flex-wrap items-center gap-2">
    {(['low', 'medium', 'high'] as const).map((impact, index) => <span key={impact} className="inline-flex items-center gap-1"><i className={`size-1.5 rounded-full ${impactStyles[impact]}`}/>{['leve', 'médio', 'alto'][index]}</span>)}
  </span>
}

function sizeImpact(value: number, total: number) {
  if (!value) return 'none'
  if (value >= 1024 * 1024 || value >= total * .12) return 'high'
  if (value >= 128 * 1024 || value >= total * .035) return 'medium'
  return 'low'
}

function formatDate(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'short', year: '2-digit' }).format(date)
}
