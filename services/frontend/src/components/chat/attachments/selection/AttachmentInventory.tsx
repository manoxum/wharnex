import { useState } from 'react'
import type { ContextInventoryEntry } from '../../../../types'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button, IconButton, Input, Select } from '../../../presentation/workbench'
import { formatAttachmentBytes } from './attachmentModel'
const PAGE_SIZE = 80
export function AttachmentInventory({ entries, loading, onSelect }: { entries: ContextInventoryEntry[]; loading: boolean; onSelect: (entry: ContextInventoryEntry, action: 'include' | 'exclude') => void }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(0)
  const needle = query.trim().toLocaleLowerCase()
  const filtered = entries.filter(entry => (filter === 'all' || entry.status === filter) && `${entry.path} ${entry.reason || ''}`.toLocaleLowerCase().includes(needle))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const start = current * PAGE_SIZE
  return <section aria-label="Attachment file inventory" className="flex min-h-0 min-w-0 flex-1 flex-col bg-whx-bg">
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-whx-border-soft px-3 py-2">
      <div className="relative min-w-32 flex-1"><span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-whx-faint"><Icon name="search" size={14}/></span><Input type="search" className="!h-8 !min-h-8 !w-full !pl-8 !text-whx-caption" aria-label="Search attachment files" placeholder="Search files or exclusion reasons…" value={query} onChange={event => { setQuery(event.target.value); setPage(0) }}/></div>
      <Select aria-label="Attachment file status" className="!h-8 !min-h-8 !w-auto !rounded-lg !text-whx-caption" value={filter} onChange={event => { setFilter(event.target.value); setPage(0) }}><option value="all">All files</option><option value="included">Included</option><option value="excluded">Excluded</option></Select>
    </div>
    <div role="table" aria-label="Attachment files" className="flex min-h-0 flex-1 flex-col">
      <div role="row" className="grid shrink-0 grid-cols-[24px_minmax(0,1fr)_88px_64px] items-center gap-2 border-b border-whx-border-soft px-3 py-2 text-whx-caption text-whx-faint"><span role="columnheader" className="sr-only">Selection</span><span role="columnheader" className="col-start-2">File</span><span role="columnheader">Status</span><span role="columnheader" className="text-right">Size</span></div>
      <div role="rowgroup" aria-label="File rows" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 [scrollbar-gutter:stable] [scrollbar-width:thin] focus-visible:outline-whx-focus">
        {filtered.slice(start, start + PAGE_SIZE).map(entry => <InventoryRow key={`${entry.status}:${entry.path}`} entry={entry} disabled={loading} onSelect={onSelect}/>)}
        {!filtered.length && <div className="grid min-h-32 content-center justify-items-center gap-2 p-5 text-center text-whx-faint"><Icon name="search" size={22}/><p className="!m-0 text-whx-caption">{loading ? 'Loading inventory…' : entries.length ? 'No files match these filters.' : 'No files in the returned inventory.'}</p>{(query || filter !== 'all') && <Button onClick={() => { setQuery(''); setFilter('all'); setPage(0) }}>Clear filters</Button>}</div>}
      </div>
    </div>
    <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-whx-border-soft bg-whx-surface px-3 py-1.5 text-whx-caption text-whx-faint"><span role="status" className="mr-auto tabular-nums">{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)}` : '0'} of {filtered.length.toLocaleString()} visible entries{filtered.length !== entries.length ? ` · ${entries.length.toLocaleString()} total` : ''}</span>{pages > 1 && <><IconButton icon="arrow-left" label="Previous file page" disabled={current === 0} onClick={() => setPage(current - 1)}/><span className="tabular-nums">{current + 1} / {pages}</span><IconButton icon="chevron-right" label="Next file page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}/></>}</footer>
  </section>
}
function InventoryRow({ entry, disabled, onSelect }: { entry: ContextInventoryEntry; disabled: boolean; onSelect: (entry: ContextInventoryEntry, action: 'include' | 'exclude') => void }) {
  const excluded = entry.status === 'excluded'
  const action = excluded ? 'include' : 'exclude'
  const locked = entry.configurable === false
  return <div role="row" className="grid min-h-8 grid-cols-[24px_minmax(0,1fr)_88px_64px] items-center gap-2 rounded-md px-2 py-1 hover:bg-whx-hover focus-within:bg-whx-hover">
    <span role="cell" className="grid place-items-center"><input type="checkbox" className="!m-0 !size-3.5 !min-h-0 !min-w-0 !shrink-0 !p-0 accent-whx-primary" checked={!excluded} disabled={disabled || locked} aria-label={`${action === 'include' ? 'Include' : 'Exclude'} ${entry.path}`} title={locked ? entry.reason || 'Protected exclusion' : `${action === 'include' ? 'Include' : 'Exclude'} ${entry.path}`} onChange={() => onSelect(entry, action)}/></span>
    <span role="cell" className="flex min-w-0 items-center gap-2" title={entry.path}><span className="shrink-0 text-whx-faint"><Icon name={entry.kind === 'directory' ? 'folder' : 'file'} size={14}/></span><code className={`truncate text-whx-caption ${excluded ? 'text-whx-faint' : 'text-whx-text'}`}>{entry.path}</code></span>
    <span role="cell" title={entry.reason} className={`flex items-center gap-1.5 text-whx-caption ${excluded ? 'text-whx-faint' : 'text-whx-soft'}`}><Icon name={locked ? 'shield' : excluded ? 'minus' : 'check'} size={12}/><span>{excluded ? 'Excluded' : 'Included'}</span></span>
    <span role="cell" className="text-right font-mono text-whx-caption tabular-nums text-whx-faint">{typeof entry.size === 'number' ? formatAttachmentBytes(entry.size) : '—'}</span>
  </div>
}
