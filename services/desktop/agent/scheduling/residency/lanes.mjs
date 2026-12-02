export const CHAT_AGENT_NAVIGATION_GAP_MS = 30_000
export const CHAT_AGENT_AWAIT_PROBE_MS = 30_000

export function chatAgentLane(task = {}) {
  const conversation = String(task.conversation_id || task.conversationId || '').trim()
  if (conversation) return `c:${conversation}`
  const chat = String(task.chat_id || task.chatId || '').trim()
  return chat ? `h:${chat}` : ''
}
