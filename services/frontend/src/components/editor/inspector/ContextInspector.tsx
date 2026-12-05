import { WorkbenchTabs } from '../../presentation/tabs'
import { useMemo, useState } from 'react'
import type { ContextInspection } from '../../../types'
import { Icon } from '../../presentation/chrome/Icon'

type View = 'files' | 'folders' | 'rules'
type Filter = 'all' | 'included' | 'excluded'
import { formatBytes } from '../../../lib/desktop/bridge/desktop'
import { Button, IconButton, Select, StatusBadge } from '../../presentation/workbench'
import { ToolSearch } from '../../presentation/tools'
import { ContextImpactLegend, ContextInventory, buildFolders, compareItems, type ContextSelection, type Direction, type SortKey } from './context'

export type { ContextSelection } from './context'

const PAGE_SIZE = 300
const filters: { id: Filter; label: string }[] = [{ id: 'included', label: 'Incluídos' }, { id: 'excluded', label: 'Excluídos' }, { id: 'all', label: 'Todos' }]

export function ContextInspector({ inspection, refreshing, configuring = false, onRefresh, onSelection }: {
  inspection: ContextInspection
  refreshing: boolean
  configuring?: boolean
  onRefresh: () => void
  onSelection?: (selection: ContextSelection) => void
}) {
  const [view, setView] = useState<View>('files')
  const [filter, setFilter] = useState<Filter>('included')
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('size')
  const [direction, setDirection] = useState<Direction>('desc')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const entries = useMemo(() => inspection.entries || [], [inspection.entries])
  const rules = inspection.rules || []
  const folders = useMemo(() => buildFolders(entries), [entries])
  const visibleItems = useMemo(() => view === 'folders' ? folders : entries.filter((entry) => entry.kind !== 'directory'), [entries, folders, view])
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return visibleItems.filter((entry) => {
      if (filter !== 'all' && entry.status !== filter && !(filter === 'included' && entry.status === 'partial')) return false
      if (!needle) return true
      return entry.path.toLowerCase().includes(needle) || (entry.reason || '').toLowerCase().includes(needle) || (entry.rule || '').toLowerCase().includes(needle)
    }).sort((left, right) => compareItems(left, right, sortKey, direction))
  }, [visibleItems, filter, query, sortKey, direction])
  const shown = filtered.slice(0, limit)

  function changeFilter(next: Filter) { setFilter(next); setLimit(PAGE_SIZE) }
  function changeQuery(next: string) { setQuery(next); setLimit(PAGE_SIZE) }
  function changeView(next: View) { setView(next); setLimit(PAGE_SIZE) }

  return <div className="grid min-w-0 gap-4" aria-busy={refreshing || configuring}>
    <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2" aria-label="Resumo do contexto">
      <Summary icon="file" label="No contexto" value={String(inspection.included_files)} detail={formatBytes(inspection.included_bytes)}/>
      <Summary icon="close" label="Excluídos" value={String(inspection.excluded_items)} detail="itens e subárvores"/>
      <Summary icon="folder" label="Pastas" value={String(folders.length)} detail="visão consolidada"/>
      <Summary icon="package" label="Snapshot" value={inspection.sha256.slice(0, 10)} detail={inspection.snapshot_id} hash/>
    </dl>
    <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-whx-border-soft">
      <WorkbenchTabs className="min-w-0 flex-[1_1_16rem]" label="Explorador do contexto" value={view} onChange={changeView} items={[
        { id: 'files', label: 'Por ficheiro', icon: 'file' }, { id: 'folders', label: 'Por pasta', icon: 'folder' }, { id: 'rules', label: 'Regras', icon: 'shield' },
      ]}/>
      <Button tone="primary" icon="refresh" disabled={refreshing || configuring} onClick={onRefresh} title="Reconstruir o ZIP e atualizar esta inspeção">{refreshing ? 'A reconstruir…' : 'Reconstruir'}</Button>
    </div>
    {view === 'rules' ? <section className="grid min-w-0 gap-2" aria-label="Política efetiva do snapshot">
      <p className="!m-0 !text-whx-label !text-whx-faint">As regras obrigatórias do Wharnex têm precedência sobre <code>whaness.yml</code>. As inclusões explícitas nunca abrem uma exceção de segurança.</p>
      {rules.map((rule) => <article className="grid gap-2 rounded-lg border border-whx-border-soft bg-whx-surface p-3" key={rule.id}>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid gap-1"><strong className="text-whx-body text-whx-text">{rule.label}</strong><span className="text-whx-caption text-whx-faint">{rule.source}</span></div>
          <StatusBadge icon={rule.enabled ? 'check' : 'close'} tone={rule.enabled ? 'success' : 'neutral'}>{rule.enabled ? 'Ativa' : 'Inativa'}</StatusBadge>
        </header>
        <p className="!m-0 !text-whx-label !text-whx-soft">{rule.description}</p>
        <div className="flex flex-wrap gap-1 text-whx-caption text-whx-faint">{rule.patterns?.length ? rule.patterns.map((pattern) => <code className="break-all rounded bg-whx-muted px-2 py-1" key={pattern}>{pattern}</code>) : <span>sem padrões configurados</span>}</div>
      </article>)}
    </section> : <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div role="group" aria-label="Filtrar inventário de contexto" className="inline-flex flex-wrap gap-1 rounded-lg border border-whx-border-soft bg-whx-surface p-0.5">
          {filters.map(({ id, label }) => <Button key={id} aria-pressed={filter === id} onClick={() => changeFilter(id)} className="!min-h-7 !border-transparent !bg-transparent aria-pressed:!border-whx-accent aria-pressed:!bg-whx-accent-soft aria-pressed:!text-whx-text">{label}</Button>)}
        </div>
        <Select aria-label="Ordenar contexto" value={sortKey} onChange={(event) => setSortKey(event.target.value as SortKey)}>
          <option value="name">Nome</option><option value="type">Tipo</option><option value="size">Tamanho</option><option value="created">Criação</option><option value="modified">Última atualização</option>
        </Select>
        <IconButton icon={direction === 'asc' ? 'arrow-up' : 'arrow-down'} label={direction === 'asc' ? 'Ordem crescente' : 'Ordem decrescente'} onClick={() => setDirection((value) => value === 'asc' ? 'desc' : 'asc')}/>
        <ToolSearch label="Pesquisar no contexto" placeholder={`Pesquisar ${view === 'folders' ? 'pastas' : 'ficheiros'}…`} value={query} onChange={changeQuery}/>
      </div>
      <ContextInventory items={shown} totalBytes={inspection.included_bytes} configuring={configuring} folders={view === 'folders'} onSelection={onSelection}/>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-whx-caption text-whx-faint">
        <span>A mostrar {shown.length} de {filtered.length} {view === 'folders' ? 'pastas' : 'ficheiros'}</span>
        <ContextImpactLegend/>
        {shown.length < filtered.length && <Button onClick={() => setLimit((value) => value + PAGE_SIZE)}>Mostrar mais {PAGE_SIZE}</Button>}
      </div>
    </>}
  </div>
}

function Summary({ icon, label, value, detail, hash }: { icon: 'file' | 'close' | 'folder' | 'package'; label: string; value: string; detail: string; hash?: boolean }) {
  return <div className="relative grid min-w-0 gap-1 rounded-lg border border-whx-border-soft bg-whx-surface py-3 pl-14 pr-3">
    <dt className="text-whx-caption text-whx-faint"><span className="absolute left-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md bg-whx-muted text-whx-accent" aria-hidden="true"><Icon name={icon} size={17}/></span>{label}</dt>
    <dd title={value} className={`m-0 truncate font-mono font-semibold leading-tight text-whx-text ${hash ? 'text-whx-label' : 'text-whx-title'}`}>{value}</dd>
    <dd title={detail} className="m-0 truncate text-whx-caption text-whx-faint">{detail}</dd>
  </div>
}
