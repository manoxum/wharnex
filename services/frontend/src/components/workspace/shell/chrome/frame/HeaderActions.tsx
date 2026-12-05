import type { ReactNode } from 'react'
import { QuickSwitcher } from '../../QuickSwitcher'
import { ControlPopover, IconButton } from '../../../../presentation/workbench'
import { announceHeaderPopover } from '../../../../../lib/desktop/bridge/headerPopover'

export function HeaderActions({ attention, onAttention, children }: { attention?: { total: number; urgent: number; actionable: number }; onAttention?: () => void; children: (close: () => void) => ReactNode }) {
  return <div className="flex h-8 shrink-0 items-center gap-1 border-l border-whx-border-soft pl-2 [&_button]:!h-8 [&_button]:!min-h-8">
    <QuickSwitcher compact/>
    <IconButton data-attention-trigger="true" label={`Centro de notificações, ${attention?.total || 0} alerta(s), ${attention?.urgent || 0} urgente(s), ${attention?.actionable || 0} com ação`} icon="bell" tone={attention?.urgent ? 'danger' : 'quiet'} badge={attention?.total || undefined} onClick={() => { announceHeaderPopover('attention'); onAttention?.() }}/>
    <ControlPopover label="Workspace actions" icon="more-horizontal" density="compact" alignment="end">{children}</ControlPopover>
  </div>
}
