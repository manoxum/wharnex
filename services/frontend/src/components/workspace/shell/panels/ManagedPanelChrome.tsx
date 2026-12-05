import { CanvasBoundary } from './CanvasBoundary'
import { useState, type ReactNode } from 'react'
import { PanelActionsTarget } from '../../../presentation/workbench/chrome'
import { translate as uiText } from '../../../../lib/workspace/localization'

/** Controls occupy their own row and cannot float over navigation or content. */
export function ManagedPanelChrome({ label, options, children }: { label: string; options: ReactNode; children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null)
  return <PanelActionsTarget.Provider value={target}>
    <div data-panel-chrome role="toolbar" aria-label={`Ferramentas do painel ${label}`} className="relative z-20 flex h-9 min-h-9 shrink-0 items-center gap-2 border-b border-whx-border-soft bg-whx-surface px-3">
      <span className="min-w-0 flex-1 truncate text-whx-caption font-medium text-whx-soft">{uiText(label)}</span>
      <div ref={setTarget} data-panel-actions className="flex min-w-0 shrink-0 items-center gap-1 [&>div]:min-w-0 [&_button]:!min-h-7 [&_button]:!h-7"/>
      {options}
    </div>
    <CanvasBoundary>{children}</CanvasBoundary>
  </PanelActionsTarget.Provider>
}
