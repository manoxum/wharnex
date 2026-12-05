import { translate as uiText } from '../../../../lib/workspace/localization'
import { useState } from 'react'
import { currentBranch, repositoryLabel, type GitRepositoryOverviewEntry } from '../../../../lib/git/workflow/gitProjectOverview'
import { Icon } from '../../../presentation/chrome/Icon'
export function RepositoryList({ entries }: { entries: GitRepositoryOverviewEntry[] }) {
  const [query,setQuery]=useState('')
  const visible=entries.filter(entry=>[repositoryLabel(entry),entry.repository.path].some(value=>value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))
  return <div className="p-2">
    <div className="sticky top-0 z-10 bg-whx-popover pb-2"><label className="flex h-8 items-center gap-2 rounded-md border border-whx-border-soft bg-whx-surface px-2 focus-within:border-whx-primary"><Icon name="search" size={13}/><input autoFocus aria-label="Find repository" placeholder="Find repository…" value={query} onChange={event=>setQuery(event.target.value)} className="!h-full !w-0 !min-w-0 !flex-1 !rounded-none !border-0 !bg-transparent !p-0 !text-whx-label !shadow-none !outline-none !ring-0 placeholder:text-whx-faint"/></label></div>
    <ul className="!m-0 grid !list-none gap-0.5 !p-0">{visible.map(entry=>{
      const branch=currentBranch(entry.overview); const available=entry.repository.available&&!!entry.overview; const linked=branch?.has_upstream&&!branch.gone
      return <li key={entry.repository.path} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-2 hover:bg-whx-hover">
        <span className="shrink-0 text-whx-faint"><Icon name={entry.repository.root?'git':'package'} size={15}/></span>
        <span className="grid min-w-0 flex-1 gap-0.5"><strong className="truncate text-whx-label font-medium" title={entry.repository.path || entry.overview?.project_path}>{uiText(repositoryLabel(entry))}</strong><small className="truncate text-whx-caption text-whx-faint" title={branch?.upstream}>{entry.overview?.detached?'Detached HEAD':branch?.name || entry.repository.current_branch || 'No branch'}{linked?<><span aria-hidden="true"> · </span><span>{branch?.upstream}</span></>:' · Local only'}</small></span>
        <span className="flex shrink-0 gap-2 font-mono text-whx-caption text-whx-faint">{available?<><span title="Commits to push">↑{branch?.ahead || 0}</span><span title="Commits to pull">↓{branch?.behind || 0}</span></>:<span className="text-whx-warning">Unavailable</span>}</span>
      </li>
    })}</ul>
    {!visible.length&&<p className="m-0 p-5 text-center text-whx-label text-whx-faint">No matching repositories.</p>}
    <p className="m-0 border-t border-whx-border-soft px-2 pb-1 pt-2 text-whx-caption leading-relaxed text-whx-faint">Choose the target repositories when you run an operation. Viewing this list does not change its scope.</p>
  </div>
}
