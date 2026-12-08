import { useState } from 'react'
import { translate as uiText } from '../../../../../lib/workspace/localization'
import type { GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'
import { Select } from '../../../../presentation/workbench'
import { Icon } from '../../../../presentation/chrome/Icon'
import { HistorySection, GitContributorsSection } from '../../../history'

type Props = { entries: GitRepositoryOverviewEntry[]; sessionId: string; view: 'history' | 'contributors' }
export function GitRepositoryViews({ entries, sessionId, view }: Props) {
  const [path, setPath] = useState('')
  const selected = entries.find(entry => entry.repository.path === path) || entries[0]
  if (!selected?.overview) return null
  return <div className="flex min-h-0 min-w-0 flex-col">
    {entries.length > 1 && <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-whx-border-soft px-4 py-2">
      <Icon name="git" size={15}/><label className="text-whx-caption text-whx-faint" htmlFor={`git-inspect-${view}`}>{uiText('Consultar repositório')}</label>
      <Select id={`git-inspect-${view}`} className="!max-w-full !flex-[0_1_320px]" value={selected.repository.path} onChange={event => setPath(event.target.value)}>
        {entries.map(entry => <option key={entry.repository.path} value={entry.repository.path}>{entry.repository.root ? uiText('Repositório principal') : entry.repository.path}</option>)}
      </Select>
    </div>}
    {view === 'history' ? <HistorySection key={selected.repository.path} sessionId={sessionId} repository={selected.repository.path} branches={selected.overview.branches}/>
      : <GitContributorsSection key={selected.repository.path} sessionId={sessionId} repository={selected.repository.path}/>}
  </div>
}
