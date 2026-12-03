import { ComposerTerminal } from '../../src/components/agent/workspace/cli/ComposerTerminal'
import { useState } from 'react'
import type { Session } from '../../src/types'
import type { WorkspaceChat } from '../../src/lib/chat/history/workspaceMemory'
import { InspectorEngineSurface } from '../../src/components/editor/inspector/engine/InspectorEngineSurface'
import { EngineControl } from '../../src/components/engine/EngineControl'
import { CliComposerActivity } from '../../src/components/engine/activity'
import { ChatTabs } from '../../src/components/chat/navigation/ChatTabs'
import { ComposerFrame } from '../../src/components/chat/composer/frame/ComposerFrame'
import { ComposerToolbar } from '../../src/components/chat/composer/toolbar/ComposerToolbar'
import { WorkspaceSideRail } from '../../src/components/workspace/shell/WorkspaceSideRail'
import { Icon } from '../../src/components/presentation/chrome/Icon'
import { Button, IconButton } from '../../src/components/presentation/workbench/controls'

const base: Session = { id: 'ses-a', project_path: '/fixture/wharnex', state: 'ready', execution_mode: 'protected', automation_mode: 'manual', created_at: '2026-12-02T08:00:00Z',
  context: { id: 'ctx', manifest: { id: 'ctx', project_root: '/fixture/wharnex', sha256: '', files: [], excluded: [], text_truncated: false } } }
const initialChats = ['a', 'b'].map((id) => ({ id, sessionId: `ses-${id}`, title: `Chat ${id.toUpperCase()}`, engine: id === 'a' ? 'codex' : 'claude',
  cliTerminalId: `pty-${id}`, cliSessionStarted: true, cliAccount: 'default', cliSessionId: `123e4567-e89b-12d3-a456-42661417400${id === 'a' ? '0' : '1'}`, items: [] } as WorkspaceChat))
const noop = async () => undefined

export function CliFixture() {
  const [chats, setChats] = useState(initialChats)
  const [active, setActive] = useState('a')
  const [drawer, setDrawer] = useState<'cli-accounts' | ''>('cli-accounts')
  const [height, setHeight] = useState(180)
  const [permission, setPermission] = useState<'ask' | 'plan' | 'auto' | 'full'>('full')
  const [model, setModel] = useState('')
  const [queueOpen, setQueueOpen] = useState(false)
  const [effort, setEffort] = useState('medium')
  const chat = chats.find((item) => item.id === active)!
  const session = { ...base, id: chat.sessionId! }
  return <div style={{ display: 'flex', height: '100vh', gap: 8, padding: 8, boxSizing: 'border-box', background: 'var(--theme-bg)', color: 'var(--theme-text)' }}>
    <WorkspaceSideRail session={session} drawer={drawer} onDrawer={(next) => setDrawer(next === 'cli-accounts' ? next : '')} drawerWidth={360}
      tools={['cli-accounts']} pinnedTools={[]} busy={false} chats={chats} archivedChats={[]} activeChatId={active} activeEvents={[]} attentionItems={[]}
      executionFIFO={[]} activeExecutionCount={0} onOpenAttention={noop} onAttentionAction={noop} onRestoreChat={noop} onDeleteArchivedChat={noop}
      onOpenFile={() => undefined} onError={() => undefined} terminalOpen={false} onToggleTerminal={() => undefined}/>
    <main style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, gap: 8 }}>
      <nav className="flex shrink-0 gap-2"><Button onClick={() => setActive('a')}>Chat A</Button><Button onClick={() => setActive('b')}>Chat B</Button></nav>
      <ChatTabs chats={chats} activeId={active} onSelect={setActive} onArchive={() => undefined}/>
      <div id="terminal-owner" className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <InspectorEngineSurface visible globallySuspended={false} activeChat={chat} chats={chats} session={session} busy={false} manualPrompt=""
          onChatGPTURL={() => true} onPlanFile={async () => ''} onBundleFile={async () => ''}
          onChatPatch={(patch) => setChats((current) => current.map((item) => item.id === active ? { ...item, ...patch } : item))}/>
      </div>
      <ComposerTerminal session={session}><ComposerFrame height={height} onHeight={setHeight} contentKey="fixture" onSubmit={(event) => event.preventDefault()}>
        <div className="composer-scroll-area"><textarea aria-label="Rascunho" defaultValue="Mensagem preservada ao recolher" className="!m-0 !min-h-24 !w-full !resize-none !border-0 !bg-transparent !p-4 !text-whx-text"/></div>
        <ComposerToolbar singleLine attachments={<button type="button" aria-label="Anexar"><Icon name="plus" size={16}/></button>}
          configuration={<EngineControl engine={chat.engine === 'claude' ? 'claude' : 'codex'} onEngine={(engine) => setChats((current) => current.map((item) => item.id === active ? { ...item, engine } : item))}
            cliPermission={permission} onCliPermission={setPermission} cliModel={model} cliEffort={effort} onCliSettings={async (settings) => { setModel(settings.model); setEffort(settings.effort) }} onCliUpdate={() => undefined}/>}
          status={<CliComposerActivity chatId={chat.id} sessionId={session.id} cliSessionId={chat.cliSessionId} engine={chat.engine === 'claude' ? 'claude' : 'codex'} hold={chat.cliHold}
            queue={<IconButton label="Fila de espera" icon="clipboard" aria-pressed={queueOpen} onClick={() => setQueueOpen(!queueOpen)}/>}
            onPause={() => setChats((current) => current.map((item) => item.id === active ? { ...item, cliHold: { kind: 'paused', since: Date.now() } } : item))}
            onResume={() => setChats((current) => current.map((item) => item.id === active ? { ...item, cliHold: undefined } : item))}/> }
          send={<button type="submit" aria-label="Enviar"><Icon name="send" size={17}/></button>} hint="Enter envia · Shift+Enter cria uma linha"/>
      </ComposerFrame></ComposerTerminal>
      <output id="terminal-input" hidden/>
    </main>
  </div>
}
