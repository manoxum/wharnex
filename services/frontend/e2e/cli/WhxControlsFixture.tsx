import { EngineControl } from '../../src/components/engine/EngineControl'
import { ComposerToolbar } from '../../src/components/chat/composer/toolbar/ComposerToolbar'
import { AgentWorkspaceSplitter } from '../../src/components/agent/workspace/AgentWorkspaceSplitter'

export function WhxControlsFixture() {
  return <div className="agent-workspace agent-rail-unified" style={{ height: 520, '--agent-chat-width': '440px' } as React.CSSProperties}>
    <div className="agent-chat-switcher">Chat</div>
    <div className="agent-chat-stage"><ComposerToolbar attachments={<button>Anexar</button>}
      configuration={<EngineControl engine="whx" onEngine={() => undefined}/>}
      safety={<button>Protected</button>} send={<button>Enviar</button>} hint="Whx"/></div>
    <AgentWorkspaceSplitter onPointerDown={() => undefined}/>
    <div className="agent-inspector-stage">Engine</div>
  </div>
}
