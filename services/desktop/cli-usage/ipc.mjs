import { listCliAccounts } from './accounts.mjs'
import { logoutCli } from './logout.mjs'
import { readCliUsage } from './read.mjs'
import { readCodexModels } from './codex-models.mjs'

/** One read-only channel. The renderer names an engine and an account id; the main process picks the directory. */
export function registerCliUsageIPC({ ipcMain, trustedSender }) {
  ipcMain.handle('wharness:cli-usage:read', async (event, request) => {
    trustedSender(event)
    return readCliUsage({ engine: request?.engine, accountId: request?.accountId })
  })
  ipcMain.handle('wharness:cli-usage:accounts', async (event, request) => {
    trustedSender(event)
    return listCliAccounts(request?.engine)
  })
  ipcMain.handle('wharness:cli-usage:logout', async (event, request) => {
    trustedSender(event)
    return logoutCli({ engine: request?.engine, accountId: request?.accountId })
  })
  ipcMain.handle('wharnex:cli-usage:codex-models', async (event, request) => {
    trustedSender(event)
    return readCodexModels(request?.accountId)
  })
}
