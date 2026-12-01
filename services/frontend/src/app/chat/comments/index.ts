import type { ChatItem, Session } from '../../../types'
import type { WorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import type { desktopBridge } from '../../../lib/desktop/bridge/desktop'
import { encodeChatAttachments } from '../../../lib/chat'
import { activePendingRequestId } from '../../../lib/agent'
import { iterationRef } from '../transcriptMetadata'

type CommentBridge = { chatgpt: Pick<NonNullable<ReturnType<typeof desktopBridge>>['chatgpt'], 'queueComment'> }

export async function sendTaskComment(bridge: CommentBridge, session: Session, chat: WorkspaceChat, message: string, attachments: File[]): Promise<ChatItem> {
  const requestId = activePendingRequestId(session) || chat.pendingPlan?.requestId
  if (!requestId) throw new Error('Nenhuma tarefa ativa para comentar.')
  const encoded = attachments.length ? await encodeChatAttachments(attachments) : []
  const commentId = crypto.randomUUID()
  const result = await bridge.chatgpt.queueComment({ cacheKey: chat.id, sessionId: session.id, text: message, url: chat.chatgptUrl, requestId, commentId, attachments: encoded, reasoningEffort: session.reasoning_effort || 'high' })
  return { id: commentId, role: 'user', source: 'user', text: message, createdAt: new Date().toISOString(),
    meta: `${result.queued ? 'Comentário em fila para a tarefa ativa' : 'Comentário enviado para a tarefa ativa'}${attachments.length ? ` · ${attachments.length} anexo(s)` : ''}`,
    iteration: iterationRef(requestId, 'submitted', ['prompt'], chat.chatgptUrl) }
}
