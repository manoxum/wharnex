import { expect, it, vi } from 'vitest'
import { ensureCliRegistry } from './registry'
import { beginCliWorkRequest, bindCliWork, readCliWork, receiveCliWork } from './store'
it('reuses the current registry, resets it before a completed cycle and restores ownership on failed submission', async () => {
  const scope = { chatId: 'registry-cycle', engine: 'codex' as const }
  const save = vi.fn(async (id: string, file: { name: string; mime: string; contentBase64: string }) => {
    expect(file.name).toBe('wharnex-tasks.json')
    return `/home/user/.wharnex/project/cli-attachments/${id}/20261202-160000.000-wharnex-tasks.json`
  })
  const previous = await ensureCliRegistry(scope, '/project', save)
  const seed = JSON.parse(atob(save.mock.calls[0][1].contentBase64))
  expect(seed).toEqual({ schema: 'wharnex.cli-tasks/v1', chat_id: scope.chatId, cycle_id: previous.cycleId, tasks: [] })
  expect(await ensureCliRegistry(scope, '/project', save)).toBe(previous)
  expect(save).toHaveBeenCalledTimes(1)
  bindCliWork(scope, 'native')
  receiveCliWork(scope, 'native', { state: 'idle', completed: true, at: new Date().toISOString(), cycleAt: '', tasksAt: '', summary: 'Done', summaryTruncated: false, tasks: [] })
  const request = beginCliWorkRequest(scope)
  expect(readCliWork(scope).registry).toBeUndefined()
  const next = await ensureCliRegistry(scope, '/project', save)
  expect(next.cycleId).not.toBe(previous.cycleId)
  request.rollback()
  expect(readCliWork(scope).registry).toBe(previous)
})
it('refuses a staged task registry outside the owning project before publishing its pointer', async () => {
  const scope = { chatId: 'registry-invalid', engine: 'claude' as const }
  await expect(ensureCliRegistry(scope, '/project', async () => '/outside/20261202-160000.000-wharnex-tasks.json')).rejects.toThrow('não pertence')
  expect(readCliWork(scope).registry).toBeUndefined()
})
it('persists the external path and refreshes a restored registry without changing its cycle', async () => {
  const scope = { chatId: 'registry-migration', engine: 'codex' as const }
  const registry = await ensureCliRegistry(scope, '/project', async (id) => `/home/user/.wharnex/project/cli-attachments/${id}/20261202-160000.000-wharnex-tasks.json`)
  const filePath = registry.filePath.replace('/home/user/', '/home/renamed/')
  bindCliWork(scope, 'migrated-session')
  receiveCliWork(scope, 'migrated-session', { state: 'working', completed: false, at: new Date().toISOString(), cycleAt: '', summary: '', summaryTruncated: false, tasksAt: '', tasks: [], registryId: registry.cycleId, registryPath: filePath })
  expect(readCliWork(scope).registry).toEqual({ ...registry, filePath })
  const key = `wharnex.cli-work-registry.v1:${scope.chatId}:codex:default`
  expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ cycleId: registry.cycleId, filePath })
})
