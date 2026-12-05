import { translate as uiText } from '../../../lib/workspace/localization'
import { useContext, type ReactNode } from 'react'
import { PanelInlineChrome } from '../workbench/chrome'
import { TabBar } from './TabBar'
import { TabButton, type TabButtonProps } from './TabButton'

export interface WorkbenchTab<Id extends string> {
  id: Id
  label: string
  icon: TabButtonProps['icon']
  badge?: ReactNode
  disabled?: boolean
  title?: string
  controls?: string
  domId?: string
}

export function WorkbenchTabs<Id extends string>({ label, value, items, onChange, className, orientation }: {
  label: string; value: Id; items: readonly WorkbenchTab<Id>[]; onChange: (id: Id) => void; className?: string; orientation?: 'horizontal' | 'vertical'
}) {
  const inline = useContext(PanelInlineChrome) && orientation !== 'vertical'
  const strip = <TabBar label={uiText(label)} orientation={orientation} className={`[&>[data-workbench-tab]]:!grow-0 [&>[data-workbench-tab]]:!px-4 ${className || ''}`}>
    {items.map((item) => <TabButton key={item.id} id={item.domId} label={uiText(item.label)} icon={item.icon} badge={item.badge}
      selected={value === item.id} disabled={item.disabled} title={item.title} aria-controls={item.controls} onClick={() => onChange(item.id)}/>)}
  </TabBar>
  return inline ? <div data-panel-tab-row className={`flex min-w-0 shrink-0 items-center bg-whx-surface [&[data-panel-tab-row]]:!p-0 [&[data-panel-tab-row]]:!border-0 [&>[role=tablist]]:min-w-0 [&>[role=tablist]]:flex-1 ${className || ''}`}>{strip}<div data-panel-toolbar-slot className="flex shrink-0 items-center empty:hidden"/></div> : strip
}
