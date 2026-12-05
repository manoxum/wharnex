import { ProjectMenu } from './chrome/projects'
import { WorkbenchHeader } from './chrome/frame/WorkbenchHeader'
import type { AppConfig, AutomationMode, ExecutionMode, Session, WorkspaceMode } from '../../../types'
import { announceHeaderPopover } from '../../../lib/desktop/bridge/headerPopover'
import { Icon } from '../../presentation/chrome/Icon'
import { ProjectGitBadge } from '../../git/history/ProjectGitBadge'
import { WorkspaceActions } from './chrome'

export function WorkspaceTopbar({ recent, onOpenProject, config, session, mode, executionMode, automationMode, attention, restartPending = false, restartBlocked = false, busy, onMode, onAttention, onRestartPending, onSettings, onClose, onSession }: {
  recent?: string[]
  onOpenProject?: (path: string) => void
  config?: AppConfig
  session: Session
  mode: WorkspaceMode
  executionMode: ExecutionMode
  automationMode: AutomationMode
  attention?: { total: number; urgent: number; actionable: number }
  restartPending?: boolean
  restartBlocked?: boolean
  busy: boolean
  onMode: (mode: WorkspaceMode) => void
  onAttention?: () => void
  onRestartPending?: () => void
  onSettings: () => void
  onClose: () => void
  onSession?: (session: Session) => void
}) {
  return <WorkbenchHeader identity={<ProjectMenu path={session.project_path} recent={recent} busy={busy} onOpen={onOpenProject} onSettings={onSettings} onHome={onClose}/>}
    branch={<><ProjectGitBadge session={session} busy={busy} onSession={onSession}/>
      <div className="mode-switch min-[901px]:!hidden" role="group" aria-label="Modo do workspace">
        <button className={mode === 'editor' ? 'active' : ''} aria-label="Editor" title="Editor" onClick={() => { announceHeaderPopover('workspace-action'); onMode('editor') }}><Icon name="code" size={15}/></button>
        <button className={mode === 'agent' ? 'active' : ''} aria-label="Agent" title="Agent" onClick={() => { announceHeaderPopover('workspace-action'); onMode('agent') }}><Icon name="agent" size={15}/></button>

      </div>
    </>} actions={<WorkspaceActions config={config} session={session} executionMode={executionMode} automationMode={automationMode} attention={attention} restartPending={restartPending} restartBlocked={restartBlocked} busy={busy} onAttention={onAttention} onRestartPending={onRestartPending} onSettings={onSettings} onClose={onClose}/>}/>
}
