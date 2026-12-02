import { desktopBridge } from '../../desktop/bridge/desktop'
import type { CliEngine } from '../contracts'

export function exportCliAccountSession(engine: CliEngine, accountId: string, password: string) {
  const operation = desktopBridge()?.cliUsage?.exportSession
  if (!operation) return Promise.reject(new Error('A exportação de sessão requer uma versão atualizada do Wharnex Desktop.'))
  return operation({ engine, accountId, password, humanConfirmed: true })
}
export function importCliAccountSession(engine: CliEngine, password: string) {
  const operation = desktopBridge()?.cliUsage?.importSession
  if (!operation) return Promise.reject(new Error('A importação de sessão requer uma versão atualizada do Wharnex Desktop.'))
  return operation({ engine, password, humanConfirmed: true })
}
