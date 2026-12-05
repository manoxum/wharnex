import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../../../presentation/chrome/Icon'
import { Button, IconButton, Input } from '../../../../presentation/workbench'
import { projectLaunch, type FolderListing } from './api'

export function FolderPicker({ title, initialPath, onSelect }: { title: string; initialPath: string; onSelect: (path: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [path, setPath] = useState(initialPath)
  const [listing, setListing] = useState<FolderListing>()
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  useEffect(() => {
    let alive = true
    setLoading(true); setError(''); setQuery('')
    projectLaunch.folders(path).then(value => { if (alive) setListing(value) }).catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'Could not open this folder') }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [path, revision])
  const entries = listing?.entries.filter(entry => entry.name.toLowerCase().includes(query.toLowerCase())) || []
  const navigate = (next: string) => { setListing(undefined); setPath(next) }
  return createPortal(<dialog ref={dialog} aria-labelledby={heading} onCancel={event => { event.preventDefault(); onSelect('') }} className="!m-auto !w-[min(640px,calc(100vw-32px))] !max-w-none !rounded-xl !border !border-whx-border !bg-whx-surface !p-0 !text-whx-text !shadow-2xl backdrop:bg-black/30">
    <header className="flex items-center justify-between border-b border-whx-border-soft px-5 py-3"><strong id={heading} className="text-whx-label">{title}</strong><IconButton icon="close" label="Cancel folder selection" onClick={() => onSelect('')}/></header>
    <div className="grid gap-3 p-4">
      <div className="flex items-center gap-2"><IconButton icon="folder" label="Home folder" onClick={() => navigate('')}/><IconButton icon="arrow-up" label="Parent folder" disabled={loading || !listing?.parent} onClick={() => navigate(listing?.parent || '')}/><span className="min-w-0 truncate font-mono text-whx-caption text-whx-soft" title={listing?.path}>{listing?.path || (loading ? 'Opening folder…' : 'Folder unavailable')}</span></div>
      <Input className="!h-10 !min-h-10" autoFocus aria-label="Filter folders" placeholder="Find a folder here…" value={query} onChange={event => setQuery(event.target.value)}/>
      <div className="h-[min(360px,45vh)] overflow-y-auto rounded-lg border border-whx-border-soft" aria-busy={loading}>
        {error ? <div role="alert" className="grid gap-3 p-4 text-whx-label text-whx-danger"><span>{error}</span><Button icon="refresh" onClick={() => setRevision(value => value + 1)}>Try again</Button></div> : loading ? <p role="status" className="p-4 text-whx-label text-whx-faint">Loading folders…</p> : entries.length ? entries.map(entry => <button type="button" key={entry.path} onClick={() => navigate(entry.path)} className="!flex !min-h-11 !w-full !items-center !gap-3 !rounded-none !border-0 !border-b !border-whx-border-soft !bg-transparent !px-4 !py-2 !text-left !text-whx-label !text-whx-soft hover:!bg-whx-hover focus-visible:!outline-whx-focus"><Icon name="folder" size={17}/><span className="min-w-0 flex-1 truncate">{entry.name}</span><Icon name="chevron-right" size={13}/></button>) : <p className="p-5 text-whx-label text-whx-faint">{query ? 'No matching folders.' : 'No subfolders. You can select this folder.'}</p>}
      </div>
      {listing?.truncated && <small className="text-whx-faint">Showing the first 1,000 folders.</small>}
    </div>
    <footer className="flex items-center justify-end gap-2 border-t border-whx-border-soft bg-whx-side px-4 py-3"><Button onClick={() => onSelect('')}>Cancel</Button><Button tone="primary" icon="check" disabled={loading || Boolean(error) || !listing} onClick={() => listing && onSelect(listing.path)}>Select this folder</Button></footer>
  </dialog>, document.body)
}
