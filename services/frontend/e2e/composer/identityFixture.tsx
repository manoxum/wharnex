import { createRoot } from 'react-dom/client'
import { ChatPanel } from '../../src/components/chat/panel/ChatPanel'
import { EditorAssistantScope } from '../../src/components/presentation/workbench/assistant'
import type { ChatPanelProps } from '../../src/components/chat/panel/panelTypes'
import type { Session } from '../../src/types'
import '../../src/styles/index.css'

const params = new URLSearchParams(location.search)
const session: Session = { id: 'identity-session', project_path: params.get('project') || '/workspace/Wharnex', state: 'ready', execution_mode: 'protected', automation_mode: 'manual', created_at: '',
  context: { id: 'context', manifest: { id: 'context', project_root: '/workspace/Wharnex', sha256: '', files: [], excluded: [], text_truncated: false } } }
const chatActions: Pick<ChatPanelProps, 'onNewChat' | 'onSelectChat' | 'onArchiveChat' | 'onRestoreChat' | 'onDeleteArchivedChat'> = {
  onNewChat: async () => {}, onSelectChat: async () => {}, onArchiveChat: async () => {}, onRestoreChat: async () => {}, onDeleteArchivedChat: async () => {},
}
createRoot(document.getElementById('root')!).render(<div className="h-screen overflow-hidden p-4">
  <EditorAssistantScope active={params.has('assistant')}>
    <ChatPanel session={session} items={[]} chats={[]} archivedChats={[]} activeChatId="identity-chat"
      engine={params.get('engine') === 'whx' ? 'whx' : 'codex'} busy={false} composerOnly onSend={async () => undefined} {...chatActions}/>
  </EditorAssistantScope>
</div>)
