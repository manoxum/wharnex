import { translate as uiText } from '../../../lib/workspace/localization'
import type { ReactNode } from 'react'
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
  return <TabBar label={uiText(label)} orientation={orientation} className={`[&>[data-workbench-tab]]:!grow-0 [&>[data-workbench-tab]]:!px-4 ${className || ''}`}>
    {items.map((item) => <TabButton key={item.id} id={item.domId} label={uiText(item.label)} icon={item.icon} badge={item.badge}
      selected={value === item.id} disabled={item.disabled} title={item.title} aria-controls={item.controls} onClick={() => onChange(item.id)}/>)}
  </TabBar>
}
