import { useEditorAssistant } from '../../presentation/workbench/assistant'
import type { ComponentProps, Ref, RefObject } from 'react'
import { AgentChatSurface } from './AgentChatSurface'
import { AgentWorkspaceSplitter } from './AgentWorkspaceSplitter'
import { ComposerTerminal } from './cli/ComposerTerminal'
import { Inspector, type InspectorTab } from '../../editor/inspector/Inspector'
import type { ChatPanelHandle } from '../../chat/panel/ChatPanel'
import type { ChatViewportStore } from '../../chat/panel/useProgressiveChatHistory'

type Props = {
  cli: boolean; singlePane: boolean; surface: 'chat' | 'inspector'; inspectorTab: InspectorTab
  onFocus: (pane: 'chat' | 'inspector') => void; onInspector: (tab: InspectorTab) => void
  onResize: ComponentProps<typeof AgentWorkspaceSplitter>['onPointerDown']
  chatProps: ComponentProps<typeof AgentChatSurface>['chatProps']; inspectorProps: ComponentProps<typeof Inspector>
  panelRef: RefObject<ChatPanelHandle | null>; viewportStore: ChatViewportStore; onExportChat?: () => Promise<void>
}

/** Keep both regions mounted while the selected engine determines their composition. */
export function AgentWorkSurfaces({ cli, singlePane, surface, inspectorTab, onFocus, onInspector, onResize, chatProps, inspectorProps, panelRef, viewportStore, onExportChat }: Props) {
  const compact = useEditorAssistant()
  const chat = <AgentChatSurface chatProps={cli ? { ...chatProps, composerOnly: true } : chatProps} inspectorProps={inspectorProps} panelRef={panelRef as Ref<ChatPanelHandle>} viewportStore={viewportStore} onExportChat={onExportChat}/>
  return <>
    <div className={`agent-chat-stage${!cli && singlePane && surface !== 'chat' ? ' surface-hidden' : ''}`} onPointerDownCapture={() => onFocus('chat')} onFocusCapture={() => onFocus('chat')}>
      {cli ? <ComposerTerminal session={inspectorProps.session}>{chat}</ComposerTerminal> : chat}
    </div>
    {!singlePane && !cli && <AgentWorkspaceSplitter onPointerDown={onResize}/>}
    <div className={`agent-inspector-stage${!cli && singlePane && surface === 'chat' ? ' surface-hidden' : ''}`} onPointerDownCapture={() => onFocus('inspector')} onFocusCapture={() => onFocus('inspector')}>
      <Inspector {...inspectorProps} embedded activeTab={cli ? 'chatgpt' : compact && inspectorTab === 'terminal' ? 'files' : inspectorTab} onTabChange={onInspector} onAdjustExecutionPlan={() => { if (inspectorProps.session.plan) panelRef.current?.prepareExecutionPlanAdjustment(inspectorProps.session.plan) }}/>
    </div>
  </>
}
