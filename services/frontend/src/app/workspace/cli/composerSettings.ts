import type { CliComposerSettings } from '../../../lib/engine'
import { createCliAccountSwitch } from './accountSwitch'
import { createCliTerminalSettingsActions } from './terminalSettingsActions'

type Input = Parameters<typeof createCliAccountSwitch>[0] & { onError: (message: string) => void }
/** Composer configuration commits all launch choices through one terminal lifecycle. */
export function createCliComposerSettings(input: Input) {
  const terminal = createCliTerminalSettingsActions({ ...input, chatId: input.chat.id, terminalId: input.chat.cliTerminalId })
  return {
    onCliPermission: terminal.permission,
    onCliAccount: (account: string) => { void createCliAccountSwitch(input)(account, account === (input.chat.cliAccount || 'default') ? { cliModel: input.chat.cliModel || '', cliEffort: input.chat.cliEffort || '', cliSubagentModel: input.chat.cliSubagentModel || '', cliSubagentEffort: input.chat.cliSubagentEffort || '' } : {}).catch((error: unknown) => input.onError(`Não foi possível mudar a conta da CLI: ${String(error)}`)) },
    onCliSettings: async ({ account, model, effort, subagentModel, subagentEffort, permission }: CliComposerSettings) => {
      try { await createCliAccountSwitch(input)(account, { cliModel: model, cliEffort: effort, ...(subagentModel !== undefined ? { cliSubagentModel: subagentModel } : {}), ...(subagentEffort !== undefined ? { cliSubagentEffort: subagentEffort } : {}), ...(permission ? { cliPermission: permission } : {}) }) }
      catch (error) {
        const message = `Não foi possível aplicar as configurações da CLI: ${String(error)}`
        input.onError(message)
        throw new Error(message)
      }
    },
  }
}
