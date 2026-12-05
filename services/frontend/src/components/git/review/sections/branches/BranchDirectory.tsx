import { useState } from 'react'
import type { GitBranch } from '../../../../../types'
import { Input, IconButton } from '../../../../presentation/workbench'
import { WorkbenchTabs } from '../../../../presentation/tabs'
import { Icon } from '../../../../presentation/chrome/Icon'

export function BranchDirectory({ branches, disabled, allowCurrentSwitch, onSwitch, onDelete, onCopy }: {
  branches: GitBranch[]; disabled: boolean; allowCurrentSwitch: boolean
  onSwitch: (name: string) => void; onDelete: (name: string) => void; onCopy: (name: string) => void
}) {
  const [query, setQuery] = useState(''), [filter, setFilter] = useState('all')
  const filtered = branches.filter(branch => branch.name.toLowerCase().includes(query.trim().toLowerCase()) && (filter === 'all' || (filter === 'remote') === Boolean(branch.remote)))
  return <section className="min-w-0 overflow-hidden rounded-xl border border-whx-border-soft bg-whx-surface" aria-label="Branch directory">
    <header className="flex flex-wrap items-center gap-2 border-b border-whx-border-soft p-2">
      <WorkbenchTabs label="Branch location" value={filter} onChange={setFilter} items={[{id:'all',label:'All',icon:'git',badge:branches.length},{id:'local',label:'Local',icon:'folder'},{id:'remote',label:'Remote',icon:'network'}]} className="!border-0 !bg-transparent"/>
      <div className="ml-auto min-w-40 flex-1 sm:max-w-72"><Input type="search" aria-label="Find branch" placeholder="Find a branch…" value={query} onChange={event => setQuery(event.target.value)}/></div>
    </header>
    <ul className="m-0 grid max-h-[360px] min-w-0 list-none divide-y divide-whx-border-soft overflow-auto p-0">
      {filtered.map(branch => <li key={`${branch.remote ? 'remote' : 'local'}:${branch.name}`} className={`flex min-w-0 flex-wrap items-center gap-3 px-3 py-2.5 ${branch.current ? 'bg-whx-accent/5' : 'hover:bg-whx-hover'}`}>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${branch.current ? 'bg-whx-accent/15 text-whx-accent' : 'bg-whx-muted text-whx-faint'}`}><Icon name={branch.remote ? 'network' : 'git'} size={15}/></span>
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex min-w-0 items-center gap-2"><span className="git-branch-name truncate text-whx-label font-semibold" title={branch.name}>{branch.name}</span>{branch.current && <small className="shrink-0 rounded-full bg-whx-accent/15 px-2 py-0.5 text-whx-caption text-whx-accent">Current</small>}</div>
          <small className="truncate text-whx-caption text-whx-faint" title={branch.subject}>{branch.subject || branch.commit_sha?.slice(0,8) || (branch.remote ? 'Remote reference' : 'Local branch')}</small>
        </div>
        <span className="flex shrink-0 items-center gap-2 text-whx-caption text-whx-faint">
          {branch.ahead > 0 && <span className="text-whx-accent" title={`${branch.ahead} commit(s) para enviar`}>↑ {branch.ahead}</span>}
          {branch.behind > 0 && <span className="text-whx-warning" title={`${branch.behind} commit(s) para receber`}>↓ {branch.behind}</span>}
          <span aria-label={branch.remote ? (branch.has_counterpart ? `Existe localmente como ${branch.counterpart}` : 'Ainda não existe localmente') : (branch.has_counterpart ? `Existe remotamente como ${branch.counterpart}` : 'Ainda não existe remotamente')} title={branch.counterpart || (branch.remote ? 'No local counterpart' : 'No remote counterpart')} className={branch.has_counterpart ? 'text-whx-soft' : 'text-whx-faint'}><Icon name="link" size={13}/></span>
          {!branch.remote && !branch.has_upstream && <span>No upstream</span>}
          {branch.has_upstream && branch.ahead === 0 && branch.behind === 0 && <span>Up to date</span>}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <IconButton label={`Copiar nome da branch ${branch.name}`} icon="copy" onClick={() => onCopy(branch.name)}/>
          {(!branch.current || allowCurrentSwitch) && <IconButton className="git-branch-switch" label={branch.remote && !branch.has_counterpart ? `Criar branch local a partir de ${branch.name}` : `Alternar para ${branch.name}`} icon={branch.remote && !branch.has_counterpart ? 'plus' : 'arrow-right'} disabled={disabled} onClick={() => onSwitch(branch.name)}/>}
          {!branch.current && <IconButton label={`Remover branch ${branch.name}`} icon="trash" disabled={disabled} onClick={() => onDelete(branch.name)}/>}
        </div>
      </li>)}
    </ul>
    {!filtered.length && <p className="m-0 p-6 text-center text-whx-label text-whx-faint">{branches.length ? 'No matching branches.' : 'No branches available.'}</p>}
  </section>
}
