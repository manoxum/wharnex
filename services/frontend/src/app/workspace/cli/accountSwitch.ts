import { loadChat, type WorkspaceChat } from '../../../lib/chat'
import { hasClaudeConversation } from '../../../lib/engine/account'
import { isCliEngine, saveLastCliSettings } from '../../../lib/engine'

type Input = {
  chat: WorkspaceChat; projectPath: string; sessionId: string
  closeTerminal: (sessionId: string, terminalId: string) => Promise<unknown>
  transfer: (sessionId: string, query: { engine: string; from: string; to: string; sessionId?: string; projectPath: string }) => Promise<{ session_id: string }>
  getChat?: () => WorkspaceChat | undefined
  updateChat: (chatId: string, projectPath: string, patch: Partial<WorkspaceChat>) => void
}

const switchingChats = new Set<string>()

/** Switch credentials while retaining the native conversation, never a summary or a new chat. */
export function createCliAccountSwitch(input: Input) {
  return async (cliAccount: string, settings: Pick<Partial<WorkspaceChat>, 'cliModel' | 'cliEffort' | 'cliSubagentModel' | 'cliSubagentEffort' | 'cliPermission'> = {}) => {
    const { chat, sessionId, projectPath } = input
    if (switchingChats.has(chat.id) || !isCliEngine(chat.engine) || (cliAccount === (chat.cliAccount || 'default') && !Object.keys(settings).length)) return
    switchingChats.add(chat.id)
    try {
      const previousAccount = chat.cliAccount || 'default'
      const changedAccount = cliAccount !== previousAccount
      if (chat.engine === 'codex' && chat.cliSessionStarted && !chat.cliSessionId &&
        loadChat(projectPath, chat.id).some((item) => item.role === 'user')) {
        throw new Error('Foi enviada uma mensagem neste chat. Aguarde a identificação da sessão nativa antes de aplicar as configurações.')
      }
      const shouldResume = chat.engine === 'codex'
        ? Boolean(chat.cliResumeRequired || chat.cliSessionId || (chat.cliSessionStarted && chat.title && chat.title !== 'Novo chat'))
        : await hasClaudeConversation(previousAccount, projectPath, chat.cliSessionId, chat.cliResumeRequired)
      if (changedAccount && shouldResume && !chat.cliSessionId) {
        throw new Error('Associe a sessão nativa a este chat antes de mudar de conta.')
      }
      if (chat.cliTerminalId) await input.closeTerminal(sessionId, chat.cliTerminalId)
      const result = changedAccount && shouldResume ? await input.transfer(sessionId, {
        engine: chat.engine, projectPath, from: previousAccount, to: cliAccount,
        sessionId: chat.cliSessionId,
      }) : undefined
      const current = input.getChat?.()
      if (input.getChat && (!current || current.engine !== chat.engine || (current.cliAccount || 'default') !== previousAccount || current.sessionId !== chat.sessionId)) return
      if (result && result.session_id !== chat.cliSessionId) {
        throw new Error('A transferência devolveu um ID diferente da sessão nativa deste chat.')
      }
      if (settings.cliModel !== undefined || settings.cliEffort !== undefined) saveLastCliSettings(chat.engine, { model: settings.cliModel, effort: settings.cliEffort })
      const request = Date.now()
      input.updateChat(chat.id, projectPath, {
        ...settings, cliAccount, cliResumeRequired: shouldResume && (chat.engine === 'claude' || chat.cliResumeRequired), cliTerminalId: '', cliSessionStarted: shouldResume,
        ...(result ? { cliSessionId: result.session_id, cliResumeRequired: true } : {}),
        cliHold: undefined, cliRecoverRequest: request, cliRestartRequest: request,
      })
    } finally { switchingChats.delete(chat.id) }
  }
}
