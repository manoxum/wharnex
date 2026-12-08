import type { ReactNode } from 'react'
import { GitTabs, type GitTab } from '../GitTabs'
import type { GitOverview } from '../../../../types'

export function GitRepositoryFrame({ overview, active, onChange, publication, notices, children, tabsOutside = false }: { tabsOutside?: boolean;
  overview: GitOverview; active: GitTab; onChange: (tab: GitTab) => void
  publication: ReactNode; notices: ReactNode; children: ReactNode
}) {
  return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
    <div data-git-repository-nav className="min-w-0 shrink-0">
      {publication}
      {!tabsOutside && <GitTabs active={active} onChange={onChange} overview={overview} orientation="horizontal"/>}
    </div>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {notices}
      {children}
    </div>
  </div>
}
