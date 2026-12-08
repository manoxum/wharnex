import { createPortal } from 'react-dom'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { GitOverview } from '../../../../types'
import type { GitRepositoryOverviewEntry } from '../../../../lib/git/workflow/gitProjectOverview'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'
import { WorkbenchTabs } from '../../../presentation/tabs/WorkbenchTabs'
import { BranchList } from './BranchList'
import { RepositoryList } from './RepositoryList'

type View = 'overview' | 'branches' | 'repositories'
export function GitQuickMenu({ overview, entries, branch, disabled, workingCount, outgoingCount, onPick, onCopy, onSwitch, actions, notice, anchorRef, panelRef }: {
  anchorRef?: RefObject<HTMLDivElement | null>; panelRef?: RefObject<HTMLElement | null>
  overview?: GitOverview; entries: GitRepositoryOverviewEntry[]; branch: string; disabled: boolean
  workingCount: number; outgoingCount: number; onPick: (name: string) => void; onCopy: (name: string) => Promise<void>
  onSwitch: () => void; actions: ReactNode; notice: string
}) {
  const [view, setView] = useState<View>('overview')
  const [position, setPosition] = useState({left: 8, top: 64, maxHeight: 500})
  const root = useRef<HTMLElement>(null)
  const picker = useRef<HTMLButtonElement>(null)
  const current = overview?.branches.find(item => item.current && !item.remote)
  const branchName = overview?.detached ? 'Detached HEAD' : overview?.current_branch || 'No branch'
  const selected = overview?.branches.find(item => item.name === branch)
  const linked = current?.has_upstream && !current.gone
  useLayoutEffect(() => {
    const place = () => {
      const anchor = anchorRef?.current?.querySelector('button')?.getBoundingClientRect()
      if (anchor) { const top = Math.min(anchor.bottom + 8, window.innerHeight - 120); setPosition({left:Math.max(8, Math.min(anchor.left, window.innerWidth - 388)),top,maxHeight:Math.max(100,window.innerHeight-top-12)}) }
    }
    place(); window.addEventListener('resize',place)
    return () => window.removeEventListener('resize',place)
  }, [anchorRef])
  function returnToOverview() { setView('overview'); requestAnimationFrame(() => picker.current?.focus()) }
  return createPortal(<section ref={panelRef || root} style={position} aria-label="Operações da branch atual" className="project-git-menu fixed z-[100] flex w-[min(380px,calc(100vw-16px))] flex-col overflow-hidden rounded-xl border border-whx-border bg-whx-popover text-whx-text shadow-[0_12px_40px_var(--theme-shadow)]">
    <header className="flex min-h-10 shrink-0 items-center gap-2 border-b border-whx-border-soft px-2 py-1.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-whx-selection text-whx-primary"><Icon name="git" size={17}/></span>
      <div className="grid min-w-0 flex-1 gap-0.5"><span className="text-whx-caption text-whx-faint">{uiText('Git do projeto')}</span><strong className="truncate text-whx-label font-semibold" title={branchName}>{branchName}</strong></div>
      <button type="button" aria-label={`Copiar nome da branch ${overview?.current_branch || ''}`} title="Copy current branch" onClick={() => void onCopy(overview?.current_branch || '')} disabled={!overview?.current_branch} className="grid size-7 shrink-0 place-items-center rounded border-0 bg-transparent p-0 text-whx-faint hover:bg-whx-hover focus-visible:outline-whx-focus"><Icon name="copy" size={13}/></button>
      <span className="max-w-28 truncate rounded border border-whx-border-soft px-1.5 py-0.5 font-mono text-whx-caption text-whx-faint" title={overview?.project_version}>{overview?.project_version || '—'}</span>
    </header>
    <WorkbenchTabs label="Git quick navigation" value={view} onChange={setView} className="shrink-0 border-b border-whx-border-soft [&>button[data-workbench-tab]]:!px-2 [&>button[data-workbench-tab]]:!min-h-7 [&>button[data-workbench-tab]]:!h-7" items={[
      {id:'overview',label:'Overview',icon:'git'}, {id:'branches',label:'Branches',icon:'bridge'}, {id:'repositories',label:'Repositories',icon:'package',badge:entries.length},
    ]}/>
    <div role="tabpanel" aria-label={view} className="min-h-0 min-w-0 overflow-y-auto overscroll-contain">
      <div className={`${view === 'overview' ? 'grid' : 'hidden'} gap-2 p-2`}>
        {!overview ? <p role="status" className="m-0 text-whx-label text-whx-faint">Loading Git status…</p> : <div className="flex items-center gap-4 rounded-md bg-whx-side px-2 py-1 text-whx-caption text-whx-faint"><span><strong className="mr-1 font-mono text-whx-text">{workingCount}</strong> changed</span><span><strong className="mr-1 font-mono text-whx-text">{outgoingCount}</strong> outgoing</span><span className="ml-auto">{entries.length} repos</span></div>}
        <button ref={picker} type="button" className="project-git-picker-trigger flex min-h-9 w-full min-w-0 items-center gap-2 rounded-md border border-whx-border-soft bg-transparent px-2 py-1 text-left hover:bg-whx-hover focus-visible:outline-whx-focus disabled:opacity-50" disabled={disabled} aria-haspopup="menu" onClick={() => setView('branches')}>
          <Icon name="git" size={15}/><span className="grid min-w-0 flex-1 gap-0.5"><span className="text-whx-caption text-whx-faint">{uiText('Trocar de branch')}</span><strong className="truncate text-whx-label font-medium" title={branch}>{branch || 'Choose branch…'}</strong></span><Icon name="chevron-right" size={13}/>
        </button>
        <div className="flex min-w-0 items-center justify-between gap-3 px-1 py-1 text-whx-caption">
          <span className="grid min-w-0 gap-1"><span className="flex items-center gap-1.5 text-whx-soft"><Icon name={linked ? 'link' : 'git'} size={12}/>{uiText(linked ? 'Ligada ao remoto' : 'Branch apenas local')}</span><span className="truncate pl-[18px] text-whx-faint" title={current?.upstream}>{linked ? current?.upstream : uiText('Sem upstream configurado')}</span></span>
          {linked && <span className="flex shrink-0 gap-3 font-mono text-whx-soft" aria-label={`${current.ahead} para enviar e ${current.behind} para receber`}><span className="flex items-center gap-1"><Icon name="arrow-up" size={12}/>{current.ahead}</span><span className="flex items-center gap-1"><Icon name="arrow-down" size={12}/>{current.behind}</span></span>}
        </div>
        {overview && !overview.available && <p className="m-0 text-whx-caption text-whx-warning">Git is unavailable for this project.</p>}
      </div>
      {view === 'branches' && <BranchList branches={overview?.branches || []} selected={branch} disabled={disabled} onCopy={onCopy} onPick={name => {onPick(name);returnToOverview()}}/>}
      {view === 'repositories' && <RepositoryList entries={entries}/>}
    </div>
    {branch && <div className="flex min-w-0 shrink-0 items-center gap-2 border-t border-whx-border-soft px-2 py-1">
      <span className="min-w-0 flex-1 truncate text-whx-caption text-whx-faint" title={branch}>{selected?.current ? 'Current branch' : 'Switch to'} <strong className="ml-1 font-medium text-whx-soft">{branch}</strong></span>
      <button type="button" disabled={disabled || !selected} onClick={onSwitch} className="inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-md border border-whx-border bg-whx-surface px-2 py-1 text-whx-caption text-whx-soft hover:bg-whx-hover focus-visible:outline-whx-focus disabled:opacity-40"><Icon name="bridge" size={13}/>{uiText('Alternar')}</button>
    </div>}
    <footer className="shrink-0 border-t border-whx-border-soft bg-whx-side p-2 [&_button]:!min-h-7 [&_button]:!py-1">{actions}</footer>
    {notice && <p role="status" className="m-0 max-h-20 shrink-0 overflow-y-auto border-t border-whx-border-soft px-2 py-1 text-whx-caption text-whx-soft">{notice}</p>}
  </section>, document.body)
}
