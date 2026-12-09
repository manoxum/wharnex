import { useState } from 'react'
import type { WorkspaceMode } from '../../../src/types'
import type { WorkspaceRailSide } from '../../../src/lib/workspace/layout/workspaceRailLayout'
import { WorkbenchDesk, WorkbenchCommandCenter, useWorkbenchAssistant, selectDeskMode, selectDeskTool, WorkspaceSideRail, WorkbenchStatusBar, WorkspaceTopbar, useWorkbenchLayout, workbenchPresentation, OperationalWorkbench, type Drawer } from '../../../src/components/workspace'
import { DeferredEditorWorkspace } from '../../../src/components/editor'
import { ProjectSettings } from '../../../src/components/project/settings/ProjectSettings'
import { ReferenceAgent } from './ReferenceAgent'
import { referenceMessages, referenceQueue } from './referenceCatalog'
import { projectPath, session } from '../catalog'

const noop = () => {}
const done = async () => {}
const chats = [{ id: 'chat-fixture', sessionId: session.id, title: 'Rever o projeto Atlas', createdAt: session.created_at, updatedAt: session.created_at }]

export function DeskFixture() {
  const layout = useWorkbenchLayout(projectPath, projectPath)
  const [mode, setMode] = useState<WorkspaceMode>('agent')
  const assistant = useWorkbenchAssistant(mode, layout.sideDrawer, layout.rightDrawer, layout.focusMode, layout.zenMode)
  const [settings, setSettings] = useState(false)
  const [path, setPath] = useState('src/app.ts')
  const [openNonce, bumpOpen] = useState(1)
  const [error, setError] = useState('')
  const selection = { mode, left: layout.sideDrawer, right: layout.rightDrawer }
  const apply = (next: typeof selection) => { setMode(next.mode); layout.setSideDrawer(next.left); layout.setRightDrawer(next.right) }
  const onMode = (next: WorkspaceMode) => apply(selectDeskMode(selection, next))
  const onTool = (tool: Exclude<Drawer, ''>, side: WorkspaceRailSide) => {
    apply(selectDeskTool(selection, tool, side, true))
  }
  const onOpenFile = (next: string) => { setPath(next); bumpOpen((value) => value + 1); setMode('editor') }
  const chatProps = {
    session, chats, archivedChats: [], activeChatId: chats[0].id, items: referenceMessages, busy: false,
    attachmentsEnabled: true, onSend: done, onNewChat: done, onSelectChat: done, onArchiveChat: done,
    onRestoreChat: done, onDeleteArchivedChat: done,
  }
  const side = (origin: WorkspaceRailSide) => <WorkspaceSideRail session={session} busy={false} side={origin}
    drawer={origin === 'left' ? layout.sideDrawer : layout.rightDrawer} companionDrawer={origin === 'left' ? layout.rightDrawer : layout.sideDrawer}
    onDrawer={origin === 'left' ? layout.setSideDrawer : layout.setRightDrawer} onNavigate={(tool) => onTool(tool, origin)}
    moreTools={origin === 'left' ? layout.railLayout.more : []} tools={layout.railLayout[origin]} pinnedTools={layout.railLayout.pinned[origin]} drawerWidth={origin === 'left' ? layout.leftDrawerWidth : layout.rightDrawerWidth}
    chats={chats} archivedChats={[]} activeChatId={chats[0].id} activeEvents={[]} attentionItems={[]} executionFIFO={referenceQueue}
    activeExecutionCount={0} onOpenAttention={done} onAttentionAction={done} onRestoreChat={done} onDeleteArchivedChat={done}
    onOpenFile={onOpenFile} onError={setError} terminalOpen={layout.terminalOpen} onToggleTerminal={layout.toggleTerminal}
  />
  return <main className={workbenchPresentation(false)}>
    <WorkspaceTopbar session={session} mode={mode} executionMode="protected" automationMode="manual" busy={false} onMode={onMode} onSettings={() => setSettings(true)} onClose={noop}/>
    <WorkbenchCommandCenter zenMode={layout.zenMode} onZen={() => layout.setZenMode(value => !value)} session={session} onMode={onMode} onTool={tool => onTool(tool, 'left')} onOpenFile={onOpenFile} onSettings={() => setSettings(true)} onTerminal={layout.toggleTerminal} onFocus={() => layout.setFocusMode(value => !value)} onRestore={layout.restoreLayout}/>
    <div className={`workspace-body ${layout.sideDrawer || layout.rightDrawer ? 'drawer-open' : ''}`}>
      <WorkbenchDesk mode={mode} assistant={assistant.visible} activeTool={assistant.tool} allowAssistant={assistant.allowed} taskCanvas onToggleAssistant={assistant.toggle}
        left={side('left')} right={side('right')}
        editor={<DeferredEditorWorkspace session={session} active={mode === 'editor'} openPath={path} openNonce={openNonce} onError={setError} onRunInTerminal={noop}/>}
        agent={<ReferenceAgent chatProps={chatProps} deskChrome singlePane={mode === 'editor' || layout.rightDrawer === 'library' || Boolean(layout.sideDrawer && layout.rightDrawer) || layout.sideDrawer === 'knowledge' || layout.sideDrawer === 'cli-accounts'}/>}
        utility={<OperationalWorkbench session={session} chats={chats} activeChatId={chats[0].id} events={[]} visible={layout.terminalOpen}
          height={layout.terminalHeight} onHeight={layout.setTerminalHeight} terminalActivation={layout.terminalActivation}
          onOpen={() => layout.setTerminalOpen(true)} onClose={() => layout.setTerminalOpen(false)}
          terminal={(active) => <section data-testid="desk-terminal" data-active={active} className="h-full bg-whx-bg p-4 font-mono text-whx-label text-whx-soft">atlas $</section>}/>}
      />
      <WorkbenchStatusBar mode={mode} executionMode="protected" automationMode="manual" terminalOpen={layout.terminalOpen} activeExecutions={0}
        layout={{ leftOpen: Boolean(layout.sideDrawer), rightOpen: Boolean(layout.rightDrawer), terminalOpen: layout.terminalOpen, focusMode: false, onLeft: layout.toggleLeft, onRight: layout.toggleRight, onTerminal: layout.toggleTerminal, onFocus: noop, onRestore: layout.restoreLayout }}/>
    </div>
    {settings && <ProjectSettings session={session} onClose={() => setSettings(false)} onError={setError}/>}
    {error && <p role="alert">{error}</p>}
  </main>
}
