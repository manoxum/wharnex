import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { createPortal } from 'react-dom'
import { useStatusOutlet } from './operations'
import type { AutomationMode, ExecutionMode, WorkspaceMode } from '../../../types'
import { automationModeLabel, isAutomaticAutomationMode } from '../../../lib/agent/runtime/automationMode'
import { Icon } from '../../presentation/chrome/Icon'
import { BundleConsumption } from '../bundles'
import { LayoutControls, type LayoutControlsProps } from './layout'

export function WorkbenchStatusBar({ mode, executionMode, automationMode, terminalOpen, activeExecutions, bundleRefreshKey = '', layout }: {
  mode: WorkspaceMode
  executionMode: ExecutionMode
  automationMode: AutomationMode
  terminalOpen: boolean
  activeExecutions: number
  bundleRefreshKey?: string
  layout?: LayoutControlsProps
}) {
  const target = useStatusOutlet()
  const status = <footer data-integrated={Boolean(target)} className={`workbench-status-bar flex min-w-0 items-center gap-x-3 text-whx-caption text-whx-faint ${target ? 'h-7 flex-1 justify-end !border-0 !bg-transparent !px-1' : 'min-h-7 shrink-0 flex-wrap gap-y-1 border-t border-whx-border-soft bg-whx-side px-3'}`} aria-label={uiText("Estado do workspace")}>
    <span className="inline-flex shrink-0 items-center gap-1.5 border-r border-whx-border-soft pr-3 font-medium text-whx-soft"><Icon name="workspace" size={13}/>{uiText(mode === 'agent' ? 'Agent' : 'Editor')}</span>
    <span className={`inline-flex shrink-0 items-center gap-1.5 ${executionMode !== 'protected' ? 'text-whx-warning' : ''}`}><Icon name={executionMode === 'protected' ? 'shield' : 'terminal'} size={13}/>{uiText(executionMode === 'protected' ? 'Protected' : executionMode === 'full' ? 'Host direto · Full' : 'Host direto · Unprotected')}</span>
    <span className="hidden items-center gap-1.5 min-[900px]:inline-flex"><Icon name={isAutomaticAutomationMode(automationMode) ? 'play' : 'agent'} size={13}/>{uiText(automationModeLabel(automationMode))}</span>
    <span className="sr-only">{uiText(terminalOpen ? 'Terminal aberto' : 'Terminal recolhido')}</span>
    {activeExecutions > 0 && <span role="status" className="inline-flex items-center gap-1.5 text-whx-running"><Icon name="refresh" size={13}/>{formatMessage('{count} running', { count: activeExecutions })}</span>}
    <div className={target ? 'hidden min-[1100px]:block' : 'ml-auto'}><BundleConsumption refreshKey={bundleRefreshKey}/></div>
    {layout && <LayoutControls {...layout} hideTerminal={Boolean(target)}/>}
  </footer>
  return target ? createPortal(status, target) : status
}
