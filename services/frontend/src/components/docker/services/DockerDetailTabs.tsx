import { WorkbenchTabs } from '../../presentation/tabs'
export function DockerDetailTabs({ value, onChange }: { value: 'overview' | 'logs'; onChange: (tab: 'overview' | 'logs') => void }) {
  return <WorkbenchTabs className="!min-w-0 !flex-1 !shrink !border-b-0 !px-1 [&>[data-workbench-tab]]:!h-9 [&>[data-workbench-tab]]:!px-3" label="Detalhes do container" value={value} onChange={onChange} items={[
    { id: 'overview', label: 'Overview', icon: 'container' }, { id: 'logs', label: 'Logs', icon: 'list' },
  ]}/>
}
