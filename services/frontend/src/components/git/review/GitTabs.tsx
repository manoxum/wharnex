import { Icon } from '../../presentation/chrome/Icon'
import { WorkbenchTabs } from '../../presentation/tabs'
import type { GitOverview } from '../../../types'
import { translate as uiText } from '../../../lib/workspace/localization'
export type GitTab = 'changes' | 'history' | 'contributors' | 'branches' | 'settings'
export type GitChangesTab = 'working' | 'pending'
export function GitTabs({ active, onChange, overview, orientation = 'horizontal' }: { active: GitTab; onChange: (tab: GitTab) => void; overview: GitOverview; orientation?: 'horizontal' | 'vertical' }) {
  const current = overview.branches.find((branch) => !branch.remote && branch.current)
  const unpublished = current?.has_upstream && !current.gone ? current.ahead : overview.commits.filter((commit) => !commit.pushed).length
  const changes = (overview.working.files?.length || overview.working.stageable_count) + unpublished
  return <WorkbenchTabs label={uiText('Secções do Git')} orientation={orientation} value={active} onChange={onChange} className={`min-h-9 shrink-0 [&_[data-workbench-tab]]:focus-visible:!outline-1 [&_[data-workbench-tab]]:focus-visible:!outline-offset-[-1px] border-b border-whx-border-soft bg-whx-side px-1 [&>[data-workbench-tab]]:!min-h-9 [&>[data-workbench-tab]]:!text-[length:calc(11px*var(--ui-font-scale))] ${orientation === 'vertical' ? 'gap-1 !border-b-0 p-2 [&>[data-workbench-tab]]:!justify-start' : ''}`} items={[
    { id: 'changes', label: uiText('Alterações'), icon: <Icon name="edit" size={16}/>, badge: changes },
    { id: 'history', label: uiText('Histórico'), icon: <Icon name="history" size={16}/>, badge: overview.commits.length },
    { id: 'contributors', label: uiText('Contribuidores'), icon: <Icon name="accounts" size={16}/> },
    { id: 'branches', label: 'Branches', icon: <Icon name="git" size={16}/>, badge: overview.branches.length },
    { id: 'settings', label: uiText('Definições'), icon: <Icon name="settings" size={16}/> },
  ]}/>
}
export function ChangesTabs({ active, workingCount, pendingCount, onChange }: {
  active: GitChangesTab; workingCount: number; pendingCount: number; onChange: (tab: GitChangesTab) => void
}) {
  return <WorkbenchTabs label={uiText('Tipos de alterações locais')} value={active} onChange={onChange} items={[
    { id: 'working', label: uiText('Alterações pendentes'), icon: <Icon name="edit" size={16}/>, badge: workingCount || undefined },
    { id: 'pending', label: uiText('Commits pendentes'), icon: <Icon name="clipboard" size={16}/>, badge: pendingCount || undefined },
  ]}/>
}
