import type { WorkspaceChat } from '../../../lib/chat'
import { hasClaudeConversation } from '../../../lib/engine/account'
import { isCliEngine } from '../../../lib/engine'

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
  return async (cliAccount: string, settings: Pick<Partial<WorkspaceChat>, 'cliModel' | 'cliEffort' | 'cliPermission'> = {}) => {
    const { chat, sessionId, projectPath } = input
    if (switchingChats.has(chat.id) || !isCliEngine(chat.engine) || (cliAccount === (chat.cliAccount || 'default') && !Object.keys(settings).length)) return
    switchingChats.add(chat.id)
    try {
      if (chat.cliTerminalId) await input.closeTerminal(sessionId, chat.cliTerminalId)
      const changedAccount = cliAccount !== (chat.cliAccount || 'default')
      const started = Boolean(chat.cliSessionStarted) && (chat.engine !== 'claude' || await hasClaudeConversation(chat.cliAccount || 'default', projectPath, chat.cliSessionId, chat.cliResumeRequired))
      const result = changedAccount && started ? await input.transfer(sessionId, {
        engine: chat.engine, projectPath, from: chat.cliAccount || 'default', to: cliAccount,
        sessionId: chat.engine === 'claude' || chat.cliResumeRequired ? chat.cliSessionId : undefined,
      }) : undefined
      const current = input.getChat?.()
      if (input.getChat && (!current || current.engine !== chat.engine || (current.cliAccount || 'default') !== (chat.cliAccount || 'default') || current.sessionId !== chat.sessionId)) return
      input.updateChat(chat.id, projectPath, {
        ...settings, cliAccount, cliResumeRequired: started && (chat.engine === 'claude' || chat.cliResumeRequired), cliTerminalId: '', cliSessionStarted: started,
        ...(result ? { cliSessionId: result.session_id, cliResumeRequired: true } : {}),
        cliHold: undefined, cliRecoverRequest: Date.now(),
      })
    } finally { switchingChats.delete(chat.id) }
  }
}
