import { hasClaudeConversation } from '../../../lib/engine/account'
import { desktopBridge } from '../../../lib/desktop/bridge/desktop'
import type { CliEngine } from '../../../lib/engine'
import type { CliUsageBridge } from '../../../lib/engine/usage'

type Query = { chatId?: string; engine: CliEngine; accountId: string; projectPath: string; sessionId?: string; title?: string; pinned: boolean; recoverOwner?: true }
export async function resolveNativeConnection(query: Query, read: CliUsageBridge['sessionMetadata'] = desktopBridge()?.cliUsage?.sessionMetadata): Promise<{ session_id?: string; terminal_id?: string; fresh?: boolean }> {
  if (query.engine === 'claude') return { session_id: query.sessionId, fresh: !await hasClaudeConversation(query.accountId, query.projectPath, query.sessionId, query.pinned, read) }
  // A chat that never produced a native conversation has nothing to resume: relaunch it fresh instead of guessing another one.
  if (!query.sessionId && !query.pinned && (!query.title || query.title === 'Novo chat')) return { fresh: true }
  if (!read) throw new Error('A recuperação da conversa requer o Wharnex Desktop atualizado.')
  if (!query.sessionId && (!query.title || query.title === 'Novo chat' || query.pinned)) throw new Error('Não foi possível identificar a sessão Codex antiga com segurança.')
  const result = await read({ engine: query.engine, accountId: query.accountId, projectPath: query.projectPath,
    ...(query.recoverOwner ? { recoverOwner: true as const, ...(query.chatId ? { chatId: query.chatId } : {}) } : {}),
    ...(query.sessionId ? { sessionId: query.sessionId } : {}),
    ...(!query.pinned && query.title && query.title !== 'Novo chat' ? { sessionName: query.title } : {}),
  })
  if (!result) throw new Error(query.pinned
    ? 'A sessão Codex guardada não foi encontrada nesta conta. O histórico e o chat foram preservados.'
    : 'Não foi possível identificar a sessão Codex antiga com segurança. O chat foi preservado; selecione a conversa nativa para a associar.')
  return result
}

export async function resolveNativeResume(query: Query, read?: CliUsageBridge['sessionMetadata']) {
  return (await resolveNativeConnection(query, read)).session_id
}
