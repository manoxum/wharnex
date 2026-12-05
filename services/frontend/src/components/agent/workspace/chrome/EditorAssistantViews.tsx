import type { InspectorTab } from '../../../editor/inspector/Inspector'
import type { AttentionTarget } from '../../../../lib/attention/center/attentionCenter'
import { Button, ControlPopover } from '../../../presentation/workbench'
import type { IconName } from '../../../presentation/chrome/Icon'
type View = 'chat' | 'files' | 'plan' | 'chatgpt'
const views: Array<{ id: View; label: string; icon: IconName }> = [{ id: 'chat', label: 'Chat', icon: 'conversation' }, { id: 'files', label: 'Files', icon: 'folder' }, { id: 'plan', label: 'Plan', icon: 'plan' }, { id: 'chatgpt', label: 'Engine', icon: 'agent' }]
export function EditorAssistantViews({ chatSelected, inspectorTab, onChat, onInspector, attention }: { chatSelected: boolean; inspectorTab: InspectorTab; onChat: () => void; onInspector: (tab: InspectorTab) => void; attention: (target: AttentionTarget) => unknown[] }) {
  const active = chatSelected ? 'chat' : inspectorTab === 'terminal' ? 'files' : inspectorTab
  const current = views.find(view => view.id === active) || views[0]
  const alerts = attention('plan').length + attention('chatgpt').length
  return <div className="shrink-0 [&>button]:!h-7 [&>button]:!min-h-7 [&>button]:!border-0 [&>button]:!bg-transparent [&>button]:!px-1.5 [&>button]:!text-whx-caption [&>button]:!shadow-none">
    <ControlPopover label="Assistant views" triggerLabel="Assistant view" triggerTitle={`Assistant view: ${current.label}`} icon={current.icon} triggerAdornment={<span className="text-whx-caption">{current.label}{alerts > 0 && <b className="ml-1 rounded bg-whx-accent-soft px-1 text-whx-accent">{alerts}</b>}</span>} density="compact" alignment="end">
      {close => <div className="grid gap-1">{views.map(view => <Button key={view.id} icon={view.icon} aria-pressed={view.id === active} className={`!min-h-8 !justify-start !border-0 !text-whx-label ${view.id === active ? '!bg-whx-accent-soft' : '!bg-transparent'}`} onClick={() => { close(); if (view.id === 'chat') onChat(); else onInspector(view.id) }}>{view.label}</Button>)}</div>}
    </ControlPopover>
  </div>
}
