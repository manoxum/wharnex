import type { CliUsageBridge } from '../usage'
import { desktopBridge } from '../../desktop/bridge/desktop'

/** Opening a Claude PTY reserves an ID; only native history proves there is a conversation to resume. */
export async function hasClaudeConversation(accountId: string, projectPath: string, sessionId?: string, pinned = false, read: CliUsageBridge['sessionMetadata'] = desktopBridge()?.cliUsage?.sessionMetadata) {
  if (!sessionId && pinned) throw new Error('Não foi possível identificar a conversa Claude guardada.')
  if (!sessionId) return false
  if (!read && pinned) return true
  if (!read) throw new Error('A verificação da conversa Claude requer o Wharnex Desktop atualizado.')
  return (await read({ engine: 'claude', accountId, projectPath, sessionId }))?.session_id === sessionId
}
