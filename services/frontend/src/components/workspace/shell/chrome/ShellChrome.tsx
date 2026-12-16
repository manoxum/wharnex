import { useEffect, useState } from 'react'
import type { WorkspaceMode } from '../../../../types'
import type { TerminalRuntimeRecord } from '../../../terminal/runtime/terminalRuntime'
import { desktopBridge } from '../../../../lib/desktop/bridge/desktop'
import { isDesktopTrayTunnelAction } from '../../../../lib/desktop/bridge/desktopTray'
import { announceHeaderPopover, subscribeOtherHeaderPopover } from '../../../../lib/desktop/bridge/headerPopover'
import { ProjectGitBadge } from '../../../git/history/ProjectGitBadge'
import { DesktopCloseDialogHost } from '../../window/DesktopCloseDialogHost'
import { TunnelOverviewModal } from '../../../project/settings/TunnelOverviewModal'
import { ProjectHomeTitlebar, WorkbenchHeader } from './frame'
import { DesktopProjectPicker } from './desktop/DesktopProjectPicker'
import { DesktopHeaderActions } from './desktop/DesktopHeaderActions'
import { DesktopWindowControls } from './desktop/DesktopWindowControls'
type ProjectRuntimeState = { selfEvolution: boolean; instanceId: string }
type ProjectAttentionState = { total: number; urgent: number; actionable: number }
export function ShellChrome({ projectActivity, projects, recent = [], activeProject, composerTypingProject, activeSessionID, terminalProcesses, activeRuntime, activeAttention, mode, busy, onActivate, onMode, onCommands, onGitSync, onAttention, onSettings, onUnbind, onLinkProject, onOpenProject, onForgetProject, onBrowseLink, onBrowseOpen, onNewWindow }: {
  projectActivity?: Record<string, { working?: boolean; terminals?: number }>
  projects: string[]; recent?: string[]; activeProject: string; composerTypingProject?: string; activeSessionID?: string; terminalProcesses?: TerminalRuntimeRecord[]; activeRuntime?: ProjectRuntimeState; activeAttention?: ProjectAttentionState; busy: boolean
  mode: WorkspaceMode
  onCommands?: () => void
  onActivate: (projectPath: string) => void; onMode: (mode: WorkspaceMode) => void; onGitSync?: () => void; onAttention?: () => void; onSettings: () => void; onUnbind: (projectPath: string) => void
  onLinkProject?: (projectPath: string) => void; onOpenProject?: (projectPath: string) => void; onForgetProject?: (projectPath: string) => void; onBrowseLink?: () => void; onBrowseOpen?: () => void; onBind?: () => void; onNewWindow: () => void
}) {
  const [tunnelsOpen, setTunnelsOpen] = useState(false)
  useEffect(() => subscribeOtherHeaderPopover('tunnels', () => setTunnelsOpen(false)), [])
  useEffect(() => {
    const tray = desktopBridge()?.tray
    if (!tray?.onAction) return
    return tray.onAction(event => {
      if (!isDesktopTrayTunnelAction(event, projects)) return
      if (event.projectPath !== activeProject) onActivate(event.projectPath)
      announceHeaderPopover('tunnels'); setTunnelsOpen(true)
    })
  }, [projects, activeProject, onActivate])
  const openTunnels = () => { announceHeaderPopover('tunnels'); setTunnelsOpen(true) }
  return <>
    {!projects.length ? <ProjectHomeTitlebar/> : <WorkbenchHeader desktop identity={<DesktopProjectPicker activity={projectActivity} projects={projects} recent={recent} activeProject={activeProject} composerTypingProject={composerTypingProject} busy={busy} onActivate={onActivate} onUnbind={onUnbind} onOpen={onOpenProject} onLink={onLinkProject} onForget={onForgetProject} onBrowse={onBrowseOpen} onBrowseLink={onBrowseLink} onNewWindow={onNewWindow}/>}
      branch={activeProject && <ProjectGitBadge sessionID={activeSessionID} busy={busy} onSync={onGitSync}/>}
      actions={<DesktopHeaderActions active={Boolean(activeProject)} busy={busy} mode={mode} runtime={activeRuntime} attention={activeAttention} onCommands={onCommands} onMode={onMode} onAttention={onAttention} onSettings={onSettings} onTunnels={openTunnels} onNewWindow={onNewWindow} onBrowse={onBrowseOpen} onBrowseLink={onBrowseLink}/>}
      controls={<DesktopWindowControls/>}/> }
    <DesktopCloseDialogHost terminals={terminalProcesses || []}/>
    {tunnelsOpen && <TunnelOverviewModal onClose={() => setTunnelsOpen(false)}/>}
    {projects.length > 1 && <span className="sr-only">{projects.length} projetos no contexto</span>}
    {composerTypingProject && <span className="sr-only">Typing in {composerTypingProject}</span>}
  </>
}
