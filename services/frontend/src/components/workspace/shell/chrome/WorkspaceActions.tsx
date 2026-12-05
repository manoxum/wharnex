import type { AppConfig, AutomationMode, ExecutionMode, Session } from '../../../../types'
import { announceHeaderPopover } from '../../../../lib/desktop/bridge/headerPopover'
import { Icon } from '../../../presentation/chrome/Icon'
import { Button, IconButton } from '../../../presentation/workbench'
import { HeaderActions } from './frame/HeaderActions'
import { CommandLauncher } from '../commands'

export function WorkspaceActions({ config, session, executionMode, automationMode, attention, restartPending, restartBlocked, busy, onAttention, onRestartPending, onSettings, onClose }: {
  config?: AppConfig; session: Session; executionMode: ExecutionMode; automationMode: AutomationMode
  attention?: { total: number; urgent: number; actionable: number }; restartPending: boolean; restartBlocked: boolean; busy: boolean
  onAttention?: () => void; onRestartPending?: () => void; onSettings: () => void; onClose: () => void
}) {
  return <div className="workspace-status !flex !min-w-0 !items-center !gap-3 min-[901px]:!pr-4 max-[900px]:!col-start-2 max-[900px]:!row-start-1 max-[900px]:!min-w-0 max-[640px]:!flex-wrap">
    <CommandLauncher expanded/>
    {session.self_evolution && <span role="img" aria-label="Auto-evolução ativa" title="Self-evolution active" className="inline-flex h-8 shrink-0 items-center gap-2 rounded-md bg-whx-accent-soft/60 px-2.5 text-whx-caption font-medium text-whx-accent"><Icon name="refresh" size={13}/><span className="hidden min-[1100px]:inline">Self-evolution</span></span>}
    {restartPending && <IconButton label="Reinício pendente" icon="refresh" tone="neutral" disabled={busy || restartBlocked} title={restartBlocked ? 'Conclua a tarefa ativa antes de reiniciar o Wharnex' : 'Alterações prontas · reinício pendente'} className="!text-whx-warning" onClick={() => { announceHeaderPopover('workspace-action'); onRestartPending?.() }}/>}
    {executionMode !== 'protected' && <span role="img" aria-label={executionMode === 'full' ? 'Host direto · Full' : 'Host direto · Unprotected'} className="inline-flex h-8 items-center gap-2 rounded-md bg-whx-danger/10 px-2 text-whx-caption text-whx-danger"><Icon name="terminal" size={14}/>{executionMode === 'full' ? 'Full' : 'Unprotected'}</span>}
    {automationMode === 'auto_approve' && <span role="img" aria-label="Automação automática com aprovação automática" className="inline-flex h-8 items-center gap-2 rounded-md bg-whx-warning/10 px-2 text-whx-caption text-whx-warning"><Icon name="play" size={13}/>Auto + approve</span>}
    <span className="sr-only">{automationMode === 'auto' && <span role="img" aria-label="Automação automática"/>}<span role="img" aria-label={config?.planner === 'openai' ? 'AI automático' : 'AI manual'}/></span>
    <HeaderActions attention={attention} onAttention={onAttention}>{close => <div className="grid gap-1">
      <Button tone="quiet" icon="settings-gear" onClick={() => { close(); announceHeaderPopover('settings'); onSettings() }}>Project settings</Button>
      <Button tone="quiet" icon="close" onClick={() => { close(); announceHeaderPopover('workspace-action'); onClose() }}>Close workspace</Button>
    </div>}</HeaderActions>
  </div>
}
