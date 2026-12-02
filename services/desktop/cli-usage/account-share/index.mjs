import { createAccountShareOperations } from './operations.mjs'
export function registerAccountShareIPC(deps) {
  const operations = createAccountShareOperations(deps)
  for (const [channel, action] of [['export-session', 'exportSession'], ['import-session', 'importSession']]) {
    deps.ipcMain.handle(`wharnex:cli-accounts:${channel}`, async (event, query) => {
      const state = deps.trustedSender(event)
      return operations[action](state?.window, query)
    })
  }
}
