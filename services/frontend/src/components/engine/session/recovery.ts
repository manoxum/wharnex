import { desktopBridge } from '../../../lib/desktop/bridge/desktop'
import type { CliEngine } from '../../../lib/engine'
import type { CliUsageBridge } from '../../../lib/engine/usage'

type Query = { engine: CliEngine; accountId: string; projectPath: string; sessionId?: string; title?: string; pinned: boolean }
export async function resolveNativeResume(query: Query, read: CliUsageBridge['sessionMetadata'] = desktopBridge()?.cliUsage?.sessionMetadata) {
  if (query.engine === 'claude') return query.sessionId
  if (!read) throw new Error('A recuperação da conversa requer o Wharnex Desktop atualizado.')
  if (!query.sessionId && (!query.title || query.title === 'Novo chat' || query.pinned)) throw new Error('Não foi possível identificar a sessão Codex antiga com segurança.')
  const result = await read({ engine: query.engine, accountId: query.accountId, projectPath: query.projectPath,
    ...(query.sessionId ? { sessionId: query.sessionId } : {}),
    ...(!query.pinned && query.title && query.title !== 'Novo chat' ? { sessionName: query.title } : {}),
  })
  if (!result) throw new Error(query.pinned
    ? 'A sessão Codex guardada não foi encontrada nesta conta. O histórico e o chat foram preservados.'
    : 'Não foi possível identificar a sessão Codex antiga com segurança. O chat foi preservado; selecione a conversa nativa para a associar.')
  return result.session_id
}
