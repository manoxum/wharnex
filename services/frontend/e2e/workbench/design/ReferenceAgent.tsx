import type { ComponentProps } from 'react'
import { AgentWorkspace } from '../../../src/components/agent/workspace/AgentWorkspace'

const noop = () => {}
const done = async () => {}
const accept = () => true
const acceptFile = async () => ''

export function ReferenceAgent({ chatProps, singlePane, deskChrome }: { chatProps: ComponentProps<typeof AgentWorkspace>['chatProps']; singlePane?: boolean; deskChrome?: boolean }) {
  const { session, chats } = chatProps
  return <AgentWorkspace session={session} busy={false} chatProps={chatProps} railVisible singlePane={singlePane} deskChrome={deskChrome}
    onOpenAttention={done} onAttentionAction={done} onOpenAttentionDrawer={noop} onReorderChat={noop}
    inspectorProps={{
      config: { planner: 'manual', sandbox: 'docker', model: 'fixture', api_configured: false, chatgpt_web_embed: true },
      session, chats, chat: chats[0], events: [], manualPrompt: '', busy: false,
      onChatGPTURL: accept, onExecute: done, onManualPlan: done, onPlanFile: acceptFile, onBundleFile: acceptFile, onSession: noop,
    }}/>
}
