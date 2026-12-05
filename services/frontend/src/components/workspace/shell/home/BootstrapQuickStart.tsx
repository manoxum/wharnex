import { WorkbenchTabs } from '../../../presentation/tabs'
export function BootstrapQuickStart({ mode, onOpen, onCreate, onClone }: { mode: string; onOpen: () => void; onCreate: () => void; onClone: () => void }) {
  return <WorkbenchTabs label="Project actions" value={mode} onChange={value => { if (value === 'open') onOpen(); else if (value === 'create') onCreate(); else onClone() }} className="!shrink-0 !rounded-t-xl !px-3 [&>[data-workbench-tab]]:!h-10" items={[
    { id: 'open', icon: 'folder', label: 'Open folder' },
    { id: 'create', icon: 'plus', label: 'Create project' },
    { id: 'clone', icon: 'git', label: 'Clone Git' },
  ]}/>
}
