import { accountProfiles } from './store.mjs'

export function registerAccountProfilesIPC({ ipcMain, trustedSender }) {
  ipcMain.handle('wharnex:cli-accounts:profiles', (event, request) => {
    trustedSender(event)
    return accountProfiles({ engine: request?.engine, seed: request?.seed })
  })
  ipcMain.handle('wharnex:cli-accounts:save-label', (event, request) => {
    trustedSender(event)
    return accountProfiles({ engine: request?.engine, profile: request?.profile, forget: request?.forget })
  })
}
