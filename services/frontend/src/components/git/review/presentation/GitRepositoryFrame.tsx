import type { ReactNode } from 'react'
import { GitTabs, type GitTab } from '../GitTabs'
import type { GitOverview } from '../../../../types'

export function GitRepositoryFrame({ overview, active, onChange, publication, notices, children, tabsOutside = false }: { tabsOutside?: boolean;
  overview: GitOverview; active: GitTab; onChange: (tab: GitTab) => void
  publication: ReactNode; notices: ReactNode; children: ReactNode
}) {
  const insights = active === 'contributors'
  return <div className={`min-h-0 min-w-0 flex-1 ${insights ? 'grid grid-rows-[auto_minmax(0,1fr)] @min-[580px]:grid-cols-[minmax(164px,24%)_minmax(0,1fr)] @min-[580px]:grid-rows-1' : 'flex flex-col'}`}>
    <div data-git-repository-nav className={insights ? 'min-h-0 min-w-0 overflow-y-auto border-b border-whx-border-soft bg-whx-side @min-[580px]:border-r @min-[580px]:border-b-0' : 'min-w-0 shrink-0'}>
      {publication}
      {!tabsOutside && <GitTabs active={active} onChange={onChange} overview={overview} orientation={insights ? 'vertical' : 'horizontal'}/>}
    </div>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {notices}
      {children}
    </div>
  </div>
}
