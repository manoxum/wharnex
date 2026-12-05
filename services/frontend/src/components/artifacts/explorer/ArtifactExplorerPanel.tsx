import { requestArtifactIndex } from '../../../lib/artifacts/bundles/artifactIndexing'
import { ArtifactLibraryGrid, ArtifactLibraryHeader, formatBytes, StorageSummary, ArtifactTable, BundlePagination, fileBase64, matchesTimeWindow, artifactKey, searchableArtifactText, compareArtifacts, messageOf, type SortMode, type ViewMode, type DirectionFilter, type LibraryMode, type TimeWindow, type PageSize } from './library'
import { EmptyState, Select } from '../../presentation/workbench'
import { ToolSearch } from '../../presentation/tools'
import { ArtifactLibraryTabs } from './ArtifactLibraryTabs'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../lib/transport/http/api'
import { confirmDialog } from '../../../lib/desktop/bridge/appDialog'
import type { BackendStorageUsage, ManagedArtifact } from '../../../types'
import { ArtifactViewerModal } from './ArtifactViewerModal'
import { BundleExplorerModal } from './BundleExplorer'
import { Icon } from '../../presentation/chrome/Icon'
import { ContentSkeleton } from '../../presentation/chrome/Skeleton'


export function ArtifactExplorerPanel({ sessionId, onError, onClose }: { sessionId: string; onError: (message: string) => void; onClose?: () => void }) {
  const [mode, setMode] = useState<LibraryMode>('library')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<ManagedArtifact[]>([])
  const [storage, setStorage] = useState<BackendStorageUsage>()
  const [selected, setSelected] = useState<ManagedArtifact>()
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [sortMode, setSortMode] = useState<SortMode>('newest')
  const [direction, setDirection] = useState<DirectionFilter>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('cards')
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [pageSize, setPageSize] = useState<PageSize>(50)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const uploadRef = useRef<HTMLInputElement>(null)

  async function refresh() {
    setLoading(true)
    try {
      const result = mode === 'library' ? await api.managedArtifacts('', false, 'library') : await api.managedArtifacts('', true)
      const nextItems = result.artifacts || []
      setItems(nextItems)
      const liveKeys = new Set(nextItems.map(artifactKey))
      setSelectedKeys((current) => new Set([...current].filter((key) => liveKeys.has(key))))
      try { setStorage(await api.storage()) } catch { setStorage(undefined) }
    } catch (error) { onError(messageOf(error)) }
    finally { setLoading(false) }
  }

  useEffect(() => { setSelected(undefined); setSelectedKeys(new Set()); void refresh() }, [mode])

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('pt')
    return items
      .filter((item) => direction === 'all' || item.artifact.direction === direction)
      .filter((item) => mode !== 'bundles' || matchesTimeWindow(item.artifact.created_at, timeWindow, dateFrom, dateTo))
      .filter((item) => !needle || searchableArtifactText(item).includes(needle))
      .sort((left, right) => compareArtifacts(left, right, sortMode))
  }, [dateFrom, dateTo, direction, items, mode, query, sortMode, timeWindow])

  const pageCount = mode !== 'bundles' || pageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredItems.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleItems = useMemo(() => {
    if (mode !== 'bundles' || pageSize === 'all') return filteredItems
    const offset = (currentPage - 1) * pageSize
    return filteredItems.slice(offset, offset + pageSize)
  }, [currentPage, filteredItems, mode, pageSize])
  const selectedItems = useMemo(() => items.filter((item) => selectedKeys.has(artifactKey(item))), [items, selectedKeys])
  const selectedBytes = useMemo(() => selectedItems.reduce((total, item) => total + item.artifact.size, 0), [selectedItems])

  useEffect(() => { setPage(1) }, [dateFrom, dateTo, direction, mode, pageSize, query, sortMode, timeWindow])

  const allVisibleSelected = visibleItems.length > 0 && visibleItems.every((item) => selectedKeys.has(artifactKey(item)))

  async function upload(files: FileList | null) {
    if (!files?.length || !sessionId) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        await api.persistArtifact(sessionId, {
          request_id: `library_${Date.now()}`,
          direction: 'input', kind: 'library', filename: file.name,
          content_type: file.type || 'application/octet-stream', content_base64: await fileBase64(file),
        })
      }
      await refresh()
    } catch (error) { onError(messageOf(error)) }
    finally { setUploading(false); if (uploadRef.current) uploadRef.current.value = '' }
  }

  function toggleSelection(item: ManagedArtifact) {
    const key = artifactKey(item)
    setSelectedKeys((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key); else next.add(key)
      return next
    })
  }

  function toggleVisibleSelection() {
    setSelectedKeys((current) => {
      const next = new Set(current)
      for (const item of visibleItems) {
        const key = artifactKey(item)
        if (allVisibleSelected) next.delete(key); else next.add(key)
      }
      return next
    })
  }

  async function remove(item: ManagedArtifact) {
    const isBundle = item.artifact.bundle
    const ok = await confirmDialog({ title: isBundle ? 'Eliminar bundle?' : 'Eliminar ficheiro?', message: `${item.artifact.name}\n\nEspaço a libertar: ${formatBytes(item.artifact.size)}.\nO objeto será removido definitivamente do armazenamento do Wharnex.`, tone: 'danger', confirmLabel: 'Eliminar' })
    if (!ok) return
    try {
      await api.deleteManagedArtifact(item.session_id, item.artifact.id)
      setSelectedKeys((current) => { const next = new Set(current); next.delete(artifactKey(item)); return next })
      if (selected && artifactKey(selected) === artifactKey(item)) setSelected(undefined)
      await refresh()
    } catch (error) { onError(messageOf(error)) }
  }

  async function removeSelected() {
    const targets = selectedItems
    if (!targets.length) return
    const bundles = targets.filter((item) => item.artifact.bundle).length
    const files = targets.length - bundles
    const parts = [bundles ? `${bundles} ${bundles === 1 ? 'bundle' : 'bundles'}` : '', files ? `${files} ${files === 1 ? 'ficheiro' : 'ficheiros'}` : ''].filter(Boolean)
    const totalBytes = targets.reduce((total, item) => total + item.artifact.size, 0)
    const ok = await confirmDialog({ title: `Eliminar ${targets.length} itens?`, message: `${parts.join(' e ')} serão removidos definitivamente do armazenamento do Wharnex.\n\nEspaço a libertar: ${formatBytes(totalBytes)}.`, tone: 'danger', confirmLabel: `Eliminar ${targets.length}` })
    if (!ok) return
    setDeleting(true)
    const failed = new Set<string>()
    try {
      for (const item of targets) {
        try { await api.deleteManagedArtifact(item.session_id, item.artifact.id) }
        catch { failed.add(artifactKey(item)) }
      }
      if (selected && targets.some((item) => artifactKey(item) === artifactKey(selected)) && !failed.has(artifactKey(selected))) setSelected(undefined)
      setSelectedKeys(failed)
      await refresh()
      if (failed.size) onError(`Não foi possível eliminar ${failed.size} ${failed.size === 1 ? 'item selecionado' : 'itens selecionados'}. Os restantes foram removidos.`)
    } finally { setDeleting(false) }
  }

  return <section aria-label="Biblioteca de ficheiros" className="file-library-panel @container flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-whx-bg text-whx-text">
    <ArtifactLibraryHeader uploadable={mode === 'library'} uploading={uploading} onUpload={() => uploadRef.current?.click()} onRefresh={() => void refresh()} onClose={onClose}/>
    <input ref={uploadRef} className="sr-only" type="file" multiple aria-label="Carregar ficheiros para a biblioteca" onChange={(event) => void upload(event.target.files)}/>

    <ArtifactLibraryTabs mode={mode} onChange={setMode}/>

    <StorageSummary storage={storage}/>

    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-whx-border-soft bg-whx-side px-4 py-3 [&>select]:max-w-full">
      <ToolSearch label="Pesquisar ficheiros" placeholder={mode === 'library' ? 'Pesquisar ficheiros, projetos ou SHA…' : 'Pesquisar bundles, chats, requests ou SHA…'} value={query} onChange={setQuery}/>
      <Select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)} aria-label="Ordenar ficheiros"><option value="newest">Mais recentes</option><option value="oldest">Mais antigos</option><option value="name-asc">Nome A–Z</option><option value="name-desc">Nome Z–A</option><option value="size-desc">Maior tamanho</option><option value="size-asc">Menor tamanho</option></Select>
      <Select value={direction} onChange={(event) => setDirection(event.target.value as DirectionFilter)} aria-label="Filtrar direção"><option value="all">Todos</option><option value="input">{mode === 'bundles' ? 'Pedidos' : 'Recebidos'}</option><option value="output">{mode === 'bundles' ? 'Respostas' : 'Devolvidos'}</option></Select>
      <div className="inline-flex shrink-0 gap-1 rounded-lg border border-whx-border-soft bg-whx-bg p-1 [&>button]:!grid [&>button]:!size-8 [&>button]:!place-items-center [&>button]:!rounded-md [&>button]:!border-0 [&>button]:!bg-transparent [&>button]:!p-0 [&>button]:!text-whx-faint [&>button.active]:!bg-whx-primary-soft [&>button.active]:!text-whx-primary" role="group" aria-label="Modo de visualização"><button type="button" className={viewMode === 'cards' ? 'active' : ''} onClick={() => setViewMode('cards')} title="Cards"><Icon name="package" size={16}/></button><button type="button" className={viewMode === 'table' ? 'active' : ''} onClick={() => setViewMode('table')} title="Tabela"><Icon name="list" size={16}/></button></div>
    </div>

    {mode === 'bundles' ? <div className="flex shrink-0 flex-wrap items-end gap-3 border-b border-whx-border-soft bg-whx-side px-4 py-3 [&>label]:grid [&>label]:min-w-0 [&>label]:gap-1 [&_span]:text-whx-caption [&_span]:text-whx-faint [&_input]:!border-whx-border [&_input]:!bg-whx-control [&_input]:!text-whx-text" aria-label="Filtros temporais de bundles">
      <label><span>Janela temporal</span><Select value={timeWindow} onChange={(event) => setTimeWindow(event.target.value as TimeWindow)} aria-label="Janela temporal"><option value="all">Todo o período</option><option value="24h">Últimas 24 horas</option><option value="7d">Últimos 7 dias</option><option value="30d">Últimos 30 dias</option><option value="90d">Últimos 90 dias</option><option value="custom">Intervalo personalizado</option></Select></label>
      {timeWindow === 'custom' ? <><label><span>De</span><input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} aria-label="Data inicial"/></label><label><span>Até</span><input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} aria-label="Data final"/></label></> : null}
      {timeWindow !== 'all' ? <button type="button" className="artifact-filter-reset" onClick={() => { setTimeWindow('all'); setDateFrom(''); setDateTo('') }}>Limpar período</button> : null}
    </div> : null}

    {mode === 'bundles' ? <BundlePagination filteredCount={filteredItems.length} pageSize={pageSize} page={currentPage} pageCount={pageCount} onPageSize={setPageSize} onPage={setPage}/> : null}

    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-whx-border-soft px-4 py-3 text-whx-caption text-whx-faint [&>div:first-child]:flex [&>div:first-child]:items-center [&>div:first-child]:gap-2 [&_strong]:font-mono [&_strong]:text-whx-text"><div><strong>{loading ? 'A carregar…' : filteredItems.length}</strong><span>{mode === 'library' ? 'ficheiros' : 'bundles'} {mode === 'bundles' ? 'filtrados' : 'visíveis'} · {items.length} no total</span></div><div className="flex min-w-0 flex-wrap items-center gap-2 [&>button]:!min-h-8 [&>button]:!rounded-lg [&>button]:!border-whx-border [&>button]:!bg-whx-control [&>button]:!px-3 [&>button]:!text-whx-caption [&>button]:!text-whx-soft [&>button.danger]:!text-whx-danger">{visibleItems.length ? <button type="button" onClick={toggleVisibleSelection}>{allVisibleSelected ? (mode === 'bundles' ? 'Limpar página' : 'Limpar visíveis') : (mode === 'bundles' ? 'Selecionar página' : 'Selecionar visíveis')}</button> : null}{selectedKeys.size ? <><span className="text-whx-caption font-medium text-whx-soft">{selectedKeys.size} selecionado{selectedKeys.size === 1 ? '' : 's'} · {formatBytes(selectedBytes)}</span><button type="button" className="danger" disabled={deleting} onClick={() => void removeSelected()}><Icon name="trash" size={12}/>{deleting ? 'A eliminar…' : `Eliminar selecionados (${selectedKeys.size})`}</button></> : <small>{mode === 'library' ? 'Use Indexar para inserir @lib no próximo prompt.' : 'Selecione a página atual ou navegue para escolher bundles antigos.'}</small>}</div></div>

    {loading && !items.length ? <ContentSkeleton label="A carregar biblioteca de ficheiros" rows={7}/>
      : !visibleItems.length ? null : viewMode === 'cards' ? <ArtifactLibraryGrid items={visibleItems} canIndex={mode === 'library'} isSelected={(item) => selectedKeys.has(artifactKey(item))} onToggleSelected={toggleSelection} onOpen={setSelected} onIndex={(item) => requestArtifactIndex('lib', `session|${item.session_id}|${item.artifact.id}`)} onDelete={(item) => void remove(item)}/>
        : <ArtifactTable items={visibleItems} mode={mode} selectedKeys={selectedKeys} allVisibleSelected={allVisibleSelected} onToggleAll={toggleVisibleSelection} onToggle={toggleSelection} onOpen={setSelected} onDelete={(item) => void remove(item)}/>}

    {!loading && !visibleItems.length && <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-auto"><EmptyState icon={mode === 'library' ? 'file' : 'package'} title={mode === 'library' ? 'Nenhum ficheiro' : 'Nenhum bundle'} description={mode === 'library' ? 'Carregue ficheiros diretamente para a biblioteca ou guarde artefactos de um chat.' : 'Ajuste os filtros ou aguarde por novos bundles trocados com os providers.'}/></div>}
    {selected?.artifact.bundle ? <BundleExplorerModal sessionId={selected.session_id} bundle={selected.artifact} onClose={() => setSelected(undefined)}/> : selected ? <ArtifactViewerModal sessionId={selected.session_id} artifactId={selected.artifact.id} items={[{ path: selected.artifact.name, size: selected.artifact.size, content_type: selected.artifact.content_type, kind: undefined }]} initialIndex={0} onClose={() => setSelected(undefined)}/> : null}
  </section>
}
