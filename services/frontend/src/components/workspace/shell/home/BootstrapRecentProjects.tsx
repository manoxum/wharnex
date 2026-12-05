import { useState } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button, ControlPopover, Input, Select } from '../../../presentation/workbench'

type Project = { path: string; name: string; shortPath: string; logo: string }
type Props = {
  projects: Project[]; layout?: 'catalogue' | 'sidebar'; model?: string; busy: boolean; desktop: boolean
  onOpen: (path: string) => void; onForget: (path: string) => void; onLogo: (path: string) => void
  onAskLogo: (path: string) => void; onDelete: (path: string) => void
}
export function BootstrapRecentProjects({ projects, layout = 'catalogue', ...actions }: Props) {
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState('recent')
  const needle = query.trim().toLocaleLowerCase()
  const filtered = projects.filter(project => `${project.name} ${project.path}`.toLocaleLowerCase().includes(needle))
  if (order === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) || a.path.localeCompare(b.path))
  return <aside className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-surface" aria-label="Recent projects">
    <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-whx-border-soft px-4 py-3">
      <strong className="text-whx-label font-semibold">Recent projects</strong>
      <span role="status" className="rounded-md bg-whx-muted px-2 py-0.5 text-whx-caption tabular-nums text-whx-faint">{needle ? `${filtered.length} / ${projects.length}` : projects.length}</span>

    </header>
    <div className="flex shrink-0 flex-wrap items-center gap-2 px-3 py-2.5">
      <div className="relative min-w-32 flex-1"><span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-whx-faint"><Icon name="search" size={15}/></span><Input className="!h-9 !min-h-9 !w-full !pl-9" type="search" aria-label="Find a recent project" placeholder="Search projects or folders…" value={query} onChange={event => setQuery(event.target.value)}/></div>
      <Select className="!h-9 !min-h-9 !w-auto !max-w-full !rounded-lg !text-whx-caption" aria-label="Project order" value={order} onChange={event => setOrder(event.target.value)}><option value="recent">Most recent</option><option value="name">Name A–Z</option></Select>
    </div>
    <div role="region" aria-label="Recent project list" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-gutter:stable] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-whx-focus">
      <div role="list" className="grid content-start gap-1">
        {filtered.map(project => <ProjectRow key={project.path} project={project} layout={layout} {...actions}/>)}
      </div>
      {!filtered.length && <div className="grid min-h-40 content-center justify-items-center gap-2 px-4 py-6 text-center"><Icon name={needle ? 'search' : 'folder'} size={24}/><strong className="text-whx-label font-medium">{needle ? 'No matching projects' : 'No recent projects yet'}</strong><p className="!m-0 text-whx-caption text-whx-faint">{needle ? 'Try a project name or part of its folder path.' : 'Open a folder or create your first project above.'}</p>{needle && <Button onClick={() => setQuery('')}>Clear search</Button>}</div>}
    </div>
  </aside>
}
function ProjectRow({ project, layout, busy, desktop, onOpen, onForget, onLogo, onAskLogo, onDelete }: Omit<Props, 'projects'> & { project: Project }) {
  return <article role="listitem" className="group flex min-w-0 items-center gap-1 rounded-xl border border-whx-border-soft bg-whx-bg/40 px-2 py-1 transition-colors hover:border-whx-accent/35 hover:bg-whx-hover focus-within:border-whx-accent/50 focus-within:bg-whx-hover">
    <button type="button" title={project.path} className="!flex !min-w-0 !flex-1 !items-center !gap-2.5 !rounded-lg !border-0 !bg-transparent !px-2 !py-2 !text-left !text-whx-text !shadow-none focus-visible:!outline-whx-focus" disabled={busy} onClick={() => onOpen(project.path)}>
      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-whx-border-soft bg-whx-bg text-whx-primary">{project.logo ? <img src={project.logo} alt="" className="size-full object-contain"/> : <Icon name="folder" size={17}/>}</span>
      <span className={`grid min-w-0 flex-1 items-center gap-x-6 gap-y-0.5 ${layout === 'catalogue' ? 'min-[780px]:grid-cols-[minmax(180px,0.6fr)_minmax(0,1fr)]' : ''}`}><strong className="truncate text-whx-label font-semibold">{project.name}</strong><small className="truncate text-whx-caption text-whx-faint" title={project.path}>{parentLocation(project.path)}</small></span>
      <span className="grid size-6 shrink-0 place-items-center text-whx-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"><Icon name="chevron-right" size={14}/></span>
    </button>
    <ControlPopover icon="more-horizontal" label={project.name} triggerLabel={`Actions for ${project.name}`} density="compact" alignment="end">{close => <div className="grid gap-1">
      <Button icon="image" disabled={busy || !desktop} className="!justify-start" onClick={() => { close(); onLogo(project.path) }}>Change logo</Button>
      <Button icon="sparkles" disabled={busy} className="!justify-start" onClick={() => { close(); onAskLogo(project.path) }}>Generate logo options</Button>
      <Button icon="close" disabled={busy} className="!justify-start" onClick={() => { close(); onForget(project.path) }}>Remove from recents</Button>
      <Button icon="trash" disabled={busy || !desktop} className="!justify-start !text-whx-danger" onClick={() => { close(); onDelete(project.path) }}>Move to trash</Button>
    </div>}</ControlPopover>
  </article>
}
function parentLocation(path: string) {
  const parts = path.replace(/\\/g, '/').split('/').filter(Boolean)
  parts.pop()
  return parts.length > 2 ? `…/${parts.slice(-2).join('/')}` : parts.join('/') || '/'
}
