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
it.each([
  '/outside',
  '/outside/.harness/cli-attachments/registry-invalid',
  '/project/.harness/cli-attachments/another-chat',
  '/outside/../project/.harness/cli-attachments/registry-invalid',
])('refuses to publish a staged task registry from %s', async (directory) => {
  const scope = { chatId: 'registry-invalid', engine: 'claude' as const }
  await expect(ensureCliRegistry(scope, '/project', async () => `${directory}/20261202-160000.000-wharnex-tasks.json`)).rejects.toThrow('não pertence')
  expect(readCliWork(scope).registry).toBeUndefined()
})

it.each(['deferred', 'migrated'] as const)('resolves the same restored cycle when storage is %s', async (generation) => {
  const scope = { chatId: `registry-restored-${generation}`, engine: 'codex' as const }
  const cycleId = '11111111-1111-4111-8111-111111111111'
  const fileName = '20261202-160000.000-wharnex-tasks.json'
  const key = `wharnex.cli-work-registry.v1:${scope.chatId}:codex:default`
  const legacyPath = `/project/.harness/cli-attachments/${scope.chatId}/${fileName}`
  const filePath = generation === 'deferred' ? legacyPath : `/home/user/.wharnex/project/cli-attachments/${scope.chatId}/${fileName}`
  localStorage.setItem(key, JSON.stringify({ chatId: scope.chatId, projectPath: '/project', cycleId, fileName, filePath: legacyPath }))
  const save = vi.fn()
  await expect(ensureCliRegistry(scope, '/project', save)).rejects.toThrow('A aguardar')
  bindCliWork(scope, 'native')
  receiveCliWork(scope, 'native', { state: 'working', completed: false, at: new Date().toISOString(), cycleAt: '', summary: '', summaryTruncated: false, tasksAt: '', tasks: [], registryId: cycleId, registryPath: filePath })
  await expect(ensureCliRegistry(scope, '/project', save)).resolves.toMatchObject({ cycleId, filePath })
  expect(save).not.toHaveBeenCalled()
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
