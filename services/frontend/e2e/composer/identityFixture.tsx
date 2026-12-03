import { createRoot } from 'react-dom/client'
import { ChatPanel } from '../../src/components/chat/panel/ChatPanel'
import type { Session } from '../../src/types'
import '../../src/styles/index.css'

const session: Session = { id: 'identity-session', project_path: new URLSearchParams(location.search).get('project') || '/workspace/Wharnex', state: 'ready', execution_mode: 'protected', automation_mode: 'manual', created_at: '',
  context: { id: 'context', manifest: { id: 'context', project_root: '/workspace/Wharnex', sha256: '', files: [], excluded: [], text_truncated: false } } }
createRoot(document.getElementById('root')!).render(<div className="h-screen overflow-hidden p-4">
  <ChatPanel session={session} items={[]} chats={[]} activeChatId="identity-chat" engine="codex" busy={false} composerOnly onSend={async () => undefined}/>
</div>)
