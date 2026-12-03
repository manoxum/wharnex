import { createUsageSampler } from './consumption/sampling.mjs'
import { registerNativeSessionsIPC } from './native-sessions/index.mjs'
import { registerAccountProfilesIPC } from './profiles/index.mjs'
import { registerSubagentIPC } from './subagents/index.mjs'
import { registerAccountShareIPC } from './account-share/index.mjs'
import { transferCodexSession, readSessionMetadata } from './session-transfer/index.mjs'
import { listCliAccounts } from './accounts.mjs'
import { logoutCli } from './logout.mjs'
import { readCliUsage } from './read.mjs'
import { readCodexModels } from './codex-models.mjs'

/** Named human account operations; the main process resolves profile directories. */
export function registerCliUsageIPC(deps) {
  const { ipcMain, trustedSender } = deps
  const sampleUsage = createUsageSampler(readCliUsage)
  registerNativeSessionsIPC(deps)
  registerAccountProfilesIPC(deps)
  registerAccountShareIPC(deps)
  registerSubagentIPC(deps)
  ipcMain.handle('wharnex:cli-usage:session-metadata', async (event, request) => {
    trustedSender(event)
    return readSessionMetadata(request || {})
  })
  ipcMain.handle('wharnex:cli-usage:transfer-codex-session', async (event, request) => {
    trustedSender(event)
    return transferCodexSession(request || {})
  })
  ipcMain.handle('wharness:cli-usage:read', async (event, request) => {
    trustedSender(event)
    return sampleUsage({ engine: request?.engine, accountId: request?.accountId })
  })
  ipcMain.handle('wharness:cli-usage:accounts', async (event, request) => {
    trustedSender(event)
    return listCliAccounts(request?.engine)
  })
  ipcMain.handle('wharness:cli-usage:logout', async (event, request) => {
    trustedSender(event)
    const query = { engine: request?.engine, accountId: request?.accountId }
    const result = await logoutCli(query)
    sampleUsage.invalidate(query)
    return result
  })
  ipcMain.handle('wharnex:cli-usage:codex-models', async (event, request) => {
    trustedSender(event)
    return readCodexModels(request?.accountId)
  })
}
