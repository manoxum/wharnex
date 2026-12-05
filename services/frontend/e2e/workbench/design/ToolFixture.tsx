import { ArtifactExplorerPanel } from '../../../src/components/artifacts/explorer/ArtifactExplorerPanel'
import { ProjectKnowledgeDrawer } from '../../../src/components/project/knowledge/ProjectKnowledgeDrawer'
import { CliAccountsDrawer } from '../../../src/components/engine/accounts/CliAccountsDrawer'
import { GitDrawer } from '../../../src/components/git/review/GitDrawer'
import { DockerServicesPanel } from '../../../src/components/docker/services/DockerServicesPanel'
import { AgentRuntimeDrawer } from '../../../src/components/agent/runtime/AgentRuntimeDrawer'
import { ChatManagementDrawer } from '../../../src/components/chat/panel/ChatManagementDrawer'
import { PlanView } from '../../../src/components/editor/inspector/plan'
import { ExecutionErrorsDrawer } from '../../../src/components/execution/history/ExecutionErrorsDrawer'
import { UITestingPanel } from '../../../src/components/project/ui-testing/UITestingPanel'
import { session, projectPath } from '../catalog'
import { archiveChats, designPlan } from './toolCatalog'

const noop = () => {}
const done = async () => {}
export function ToolFixture({ tool }: { tool: string }) {
  return <main className="grid h-screen min-h-0 bg-whx-workspace p-3 text-whx-text">
    <div className="min-h-0 min-w-0 overflow-hidden rounded-xl border border-whx-border-soft bg-whx-bg">
      {tool === 'library' && <ArtifactExplorerPanel sessionId={session.id} onError={noop} onClose={noop}/>}
      {tool === 'knowledge' && <ProjectKnowledgeDrawer session={session} onClose={noop}/>}
      {tool === 'accounts' && <CliAccountsDrawer session={session} onClose={noop}/>}
      {tool === 'git' && <GitDrawer session={session} busy={false} onClose={noop}/>}
      {tool === 'docker' && <DockerServicesPanel session={session} onClose={noop} onError={noop} onRunInTerminal={noop}/>}
      {tool === 'runtime' && <AgentRuntimeDrawer projectPath={projectPath} onClose={noop} chats={[{ id: 'active-chat', title: 'Unificar a experiência', sessionId: session.id }]}/>}
      {tool === 'chats' && <ChatManagementDrawer onRename={undefined} onGenerate={undefined} projectPath={projectPath} savedChats={[]} archivedChats={archiveChats} busy={false} onClose={noop} onRestoreArchived={done} onDeleteArchived={done}/>}
      {tool === 'plan' && <div className="h-full overflow-auto"><PlanView session={{ ...session, plan: designPlan, policy: { allowed: true, risk: 'low', reasons: [] } }} canExecute needsApproval onExecute={done}/></div>}
      {tool === 'problems' && <ExecutionErrorsDrawer chats={[]} activeChatId="active-chat" currentSession={session} onClose={noop}/>}
      {tool === 'ui' && <UITestingPanel session={session} onClose={noop} onError={noop}/>}
    </div>
  </main>
}
