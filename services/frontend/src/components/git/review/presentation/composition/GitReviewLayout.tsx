import type { ReactNode } from 'react'
import type { GitOverview } from '../../../../../types'
import type { GitRepositoryOverviewEntry } from '../../../../../lib/git/workflow/gitProjectOverview'
import type { GitTab, GitChangesTab } from '../../GitTabs'
import { GitRepositorySummary } from '../../../history/GitRepositorySummary'
import { GitRepositoryFrame } from '../GitRepositoryFrame'
import { GitStudioFrame } from '../GitStudioFrame'
import { visibleChangesRepositories } from '../../changes'

export function GitReviewLayout({ active, changesTab, entries, overview, onChange, preview, notices, children }: {
  active: GitTab; changesTab: GitChangesTab; entries: GitRepositoryOverviewEntry[]; overview: GitOverview
  onChange: (tab: GitTab) => void; preview?: ReactNode; notices: ReactNode; children: ReactNode
}) {
  const hasFiles = entries.some(entry => entry.overview?.working.files.length)
  const reviewing = active === 'changes' && changesTab === 'working' && hasFiles
  const summary = active === 'changes' ? visibleChangesRepositories(entries) : entries
  return <GitRepositoryFrame tabsOutside overview={overview} active={active} onChange={onChange}
    publication={summary.length > 1 ? <GitRepositorySummary compact entries={summary}/> : undefined} notices={notices}>
    <GitStudioFrame reviewing={reviewing} preview={preview}>{children}</GitStudioFrame>
  </GitRepositoryFrame>
}
