import type { ComponentProps } from 'react'
import type { WorkspaceChat } from '../../../../lib/chat/history/workspaceMemory'
import { InspectorEngineSurface } from './InspectorEngineSurface'

type Props = Omit<ComponentProps<typeof InspectorEngineSurface>, 'activeChat' | 'sessionBound'> & { chat?: WorkspaceChat }

/** A chat being restored must never attach its CLI to the outgoing chat's backend session. */
export function InspectorChatEngines({ chat, chats, session, ...props }: Props) {
  const activeChat = (chats?.length ? chats : chat ? [chat] : []).find((item) => item.id === chat?.id)
  if (!activeChat) return <InspectorEngineSurface {...props} session={session} chats={chats} sessionBound={false}/>
  const engineSuspended = activeChat.sessionId !== session.id
  return <InspectorEngineSurface {...props} session={session} chats={chats} activeChat={activeChat}
    sessionBound={!engineSuspended} chatgptUrl={activeChat.chatgptUrl}/>
}
