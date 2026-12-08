import { translate as uiText } from "../../../lib/workspace/localization"
import { WorkbenchTabs } from '../../presentation/tabs'
export function DockerDetailTabs({ value, onChange }: { value: 'overview' | 'logs'; onChange: (tab: 'overview' | 'logs') => void }) {
  return <WorkbenchTabs className="!min-w-0 !flex-1 !shrink !border-b-0 !px-1 [&>[data-workbench-tab]]:!h-7 [&>[data-workbench-tab]]:!px-2" label={uiText("Detalhes do container")} value={value} onChange={onChange} items={[
    { id: 'overview', label: uiText('Overview'), icon: 'container' }, { id: 'logs', label: 'Logs', icon: 'list' },
  ]}/>
}
