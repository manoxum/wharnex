import { expect, it, vi } from 'vitest'
import { ensureCliRegistry } from './registry'
import { beginCliWorkRequest, bindCliWork, readCliWork, receiveCliWork } from './store'
it('reuses the current registry, resets it before a completed cycle and restores ownership on failed submission', async () => {
  const scope = { chatId: 'registry-cycle', engine: 'codex' as const }
  const save = vi.fn(async (id: string, file: { name: string; mime: string; contentBase64: string }) => {
    expect(file.name).toBe('wharnex-tasks.json')
    return `/project/.harness/cli-attachments/${id}/20261202-160000.000-wharnex-tasks.json`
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
