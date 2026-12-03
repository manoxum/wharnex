import type { WorkspaceChat } from '../../../lib/chat'

type Input = {
  chatId: string
  projectPath: string
  sessionId: string
  terminalId?: string
  closeTerminal: (sessionId: string, terminalId: string) => Promise<unknown>
  updateChat: (chatId: string, projectPath: string, patch: Partial<WorkspaceChat>) => void
}

/** Restarts one chat's CLI terminal while applying its selected launch settings together. */
export function createCliTerminalSettingsActions(input: Input) {
  const relaunch = (patch: Partial<WorkspaceChat>) => {
    if (input.terminalId) void input.closeTerminal(input.sessionId, input.terminalId).catch(() => undefined)
    const request = Date.now()
    input.updateChat(input.chatId, input.projectPath, { ...patch, cliTerminalId: '', cliRecoverRequest: request, cliRestartRequest: request })
  }
  return {
    permission: (cliPermission: NonNullable<WorkspaceChat['cliPermission']>) => relaunch({ cliPermission }),
    model: (cliModel: string, cliEffort?: string) => {
      const patch: Partial<WorkspaceChat> = { cliModel }
      if (cliEffort !== undefined) patch.cliEffort = cliEffort
      relaunch(patch)
    },
    effort: (cliEffort: string) => relaunch({ cliEffort }),
  }
}
