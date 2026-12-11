import { ControlPopover } from '../../presentation/workbench'
import { ComposerRequestControls, type ComposerRequestControlsProps } from './ComposerRequestControls'
import { ComposerModelControl } from './choices'
import type { Session } from '../../../types'
import { EngineControl, type EngineControlProps } from '../../engine/EngineControl'
import { isCliEngine } from '../../../lib/engine'

type Modes = 'automationMode' | 'effortLevel' | 'reasoningEffort' | 'contextMode' | 'chatTransportMode'
type Props = Omit<ComposerRequestControlsProps, Modes> & Partial<Pick<ComposerRequestControlsProps, Modes>> & Partial<EngineControlProps> & {
  session: Pick<Session, 'automation_mode' | 'effort_level' | 'reasoning_effort' | 'context_mode' | 'chat_transport_mode'>
  workspaceChatId: string
  conversationUrl?: string
  requestActive: boolean
  projectPath?: string
}

export function ComposerSessionControls({ session, workspaceChatId, conversationUrl, requestActive, engine, onEngine, cliPermission, cliAccount, cliModel, cliEffort, cliSubagentModel, cliSubagentEffort, onCliSettings, onCliUpdate, hasContext, projectPath, ...controls }: Props) {
  const chatTransportMode = controls.chatTransportMode || session.chat_transport_mode || 'scraper'
  const effective = engine ?? (chatTransportMode === 'manual' ? 'manual' : 'whx')
  const cli = isCliEngine(effective)
  // The engine menu belongs to chats; surfaces without engine switching keep the transport choice.
  const engineMenu = Boolean(projectPath && onEngine)
  return <>
    {engineMenu && <EngineControl engine={effective} onEngine={onEngine} cliPermission={cliPermission} cliAccount={cliAccount} cliModel={cliModel} cliEffort={cliEffort} cliSubagentModel={cliSubagentModel} cliSubagentEffort={cliSubagentEffort} onCliSettings={onCliSettings} onCliUpdate={onCliUpdate} hasContext={hasContext} disabled={controls.busy || (requestActive && !cli)}/>}
    {!cli && <ControlPopover label="WHX settings" icon="settings" description="Automation, context, effort and model for this conversation."><div className="grid gap-4 [&_select]:!min-h-8 [&_select]:!w-full [&_label]:!min-h-8 [&_label]:!w-full [&_label]:!justify-between [&_label]:!gap-4">
    <ComposerRequestControls {...controls}
      showChatGPTTransport={!engineMenu}
      automationMode={controls.automationMode || session.automation_mode || 'manual'}
      effortLevel={controls.effortLevel || session.effort_level || 'high'}
      reasoningEffort={controls.reasoningEffort || session.reasoning_effort || 'high'}
      contextMode={controls.contextMode || session.context_mode || 'full'}
      chatTransportMode={chatTransportMode} />
    <ComposerModelControl workspaceChatId={workspaceChatId} url={conversationUrl} disabled={Boolean(controls.busy) || requestActive || chatTransportMode === 'manual'} />
    </div></ControlPopover>}
  </>
}
