import type { WorkScope } from './types'
import { readCliWork, setCliRegistry } from './store'
import { isRegistryPath } from './registryPath'
export type CliTaskRegistry = { chatId: string; cycleId: string; fileName: string; filePath: string; projectPath: string; needsResolution?: boolean }
type Save = (chatId: string, file: { name: string; mime: string; contentBase64: string }) => Promise<string>
/** A dedicated data file works even when a CLI/model does not expose a native planning tool. */
export async function ensureCliRegistry(scope: WorkScope, projectPath: string, save: Save) {
  const existing = readCliWork(scope).registry
  if (existing && existing.chatId === scope.chatId && existing.projectPath === projectPath) {
    if (existing.needsResolution || !isRegistryPath(existing.filePath, scope.chatId, existing.fileName, projectPath)) {
      throw new Error('A aguardar a localização do registo de tarefas após migração.')
    }
    return existing
  }
  const cycleId = crypto.randomUUID()
  const seed = JSON.stringify({ schema: 'wharnex.cli-tasks/v1', chat_id: scope.chatId, cycle_id: cycleId, tasks: [] }, null, 2)
  const contentBase64 = btoa(Array.from(new TextEncoder().encode(seed), (byte) => String.fromCharCode(byte)).join(''))
  const filePath = await save(scope.chatId, { name: 'wharnex-tasks.json', mime: 'application/json', contentBase64 })
  const fileName = filePath.split(/[\\/]/).at(-1) || ''
  if (!/^\d{8}-\d{6}\.\d{3}-wharnex-tasks\.json$/.test(fileName)) throw new Error('O ficheiro de tarefas não recebeu uma identidade válida.')
  if (!isRegistryPath(filePath, scope.chatId, fileName, projectPath)) throw new Error('O ficheiro de tarefas não pertence a este projeto.')
  const registry = { chatId: scope.chatId, cycleId, fileName, filePath, projectPath }
  setCliRegistry(scope, registry)
  return registry
}
