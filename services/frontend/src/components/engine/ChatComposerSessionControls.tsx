import type { ChatPanelProps } from '../chat/panel/panelTypes'
import { ComposerSessionControls } from '../chat/composer/ComposerSessionControls'
import type { PlannerEngine } from '../../lib/engine'

type Props = Pick<ChatPanelProps, 'session' | 'activeChatId' | 'chats' | 'taskInFlight' | 'preparedAttachmentCount' | 'automationMode' | 'effortLevel' | 'reasoningEffort' | 'chatTransportMode' | 'busy' | 'onAutomationMode' | 'onEffortLevel' | 'onReasoningEffort' | 'onContextMode' | 'onChatTransportMode' | 'onEngine' | 'cliPermission' | 'onCliPermission' | 'cliAccount' | 'cliModel' | 'cliEffort' | 'cliSubagentModel' | 'cliSubagentEffort' | 'onCliSettings' | 'onCliUpdate'> & { engine?: PlannerEngine; hasContext?: boolean }
export function ChatComposerSessionControls({ activeChatId, chats, taskInFlight, preparedAttachmentCount, ...controls }: Props) {
  const chatId = activeChatId || controls.session.chat_id || ''
  return <ComposerSessionControls key={chatId} {...controls} workspaceChatId={chatId} projectPath={controls.session.project_path}
    conversationUrl={chats.find((chat) => chat.id === chatId)?.chatgptUrl}
    requestActive={Boolean(taskInFlight || preparedAttachmentCount)}/>
}
