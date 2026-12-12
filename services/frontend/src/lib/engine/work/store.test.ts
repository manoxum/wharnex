import * as sound from '../../attention/sound'
import { expect, it, vi } from 'vitest'
import { beginCliWorkRequest, bindCliWork, readCliWork, receiveCliWork, setCliRegistry } from './store'
import type { NativeWork } from './types'
const native = (at: number, completed: boolean): NativeWork => ({ state: completed ? 'idle' : 'working', completed, at: new Date(at).toISOString(), cycleAt: '', summary: completed ? 'Done' : '', summaryTruncated: false, tasksAt: '', tasks: [{ id: 'one', title: 'Implement', status: completed ? 'completed' : 'in_progress', source: 'update_plan' }] })
it('clears a completed task list before a new send and restores it on failed delivery', () => {
  const scope = { chatId: 'work-cycle-test', engine: 'codex' as const }
  bindCliWork(scope, 'native'); receiveCliWork(scope, 'native', native(1000, true))
  const request = beginCliWorkRequest(scope, 2000)
  expect(request.fresh).toBe(true); expect(readCliWork(scope).tasks).toEqual([])
  receiveCliWork(scope, 'native', native(1000, true))
  expect(readCliWork(scope).state).toBe('working')
  request.rollback()
  expect(readCliWork(scope).tasks[0].status).toBe('completed')
})
it('preserves the current task list for incremental requests and rejects foreign-session updates', () => {
  const scope = { chatId: 'incremental-test', engine: 'claude' as const }
  bindCliWork(scope, 'right'); receiveCliWork(scope, 'right', native(3000, false))
  const request = beginCliWorkRequest(scope, 4000)
  expect(request.fresh).toBe(false); expect(readCliWork(scope).tasks[0].status).toBe('in_progress')
  receiveCliWork(scope, 'wrong', native(5000, true))
  expect(readCliWork(scope).state).toBe('working')
  receiveCliWork(scope, 'right', native(5000, true))
  expect(readCliWork(scope).state).toBe('idle')
  request.rollback()
  expect(readCliWork(scope).native?.completed).toBe(true)
})

it('chimes once for a new native completion, without replaying restored results', () => {
  const play = vi.spyOn(sound, 'playCompletionSound').mockImplementation(() => undefined)
  const scope = { chatId: 'completion-sound-test', engine: 'codex' as const }
  const now = Date.now()
  bindCliWork(scope, 'native')
  receiveCliWork(scope, 'native', native(now, true))
  expect(play).not.toHaveBeenCalled()
  beginCliWorkRequest(scope, now + 1)
  receiveCliWork(scope, 'wrong-owner', native(now + 2, true))
  receiveCliWork(scope, 'native', native(now, true))
  expect(play).not.toHaveBeenCalled()
  receiveCliWork(scope, 'native', native(now + 2, true))
  receiveCliWork(scope, 'native', native(now + 2, true))
  expect(play).toHaveBeenCalledTimes(1)
  play.mockRestore()
})

it('keeps the same registry object while its resolved path is unchanged, so the observer poll does not restart itself', () => {
  const scope = { chatId: 'registry-identity-test', engine: 'claude' as const }
  const fileName = '20261212-100000.000-wharnex-tasks.json'
  const cycleId = '11111111-1111-4111-8111-111111111111'
  const filePath = `/home/u/.wharnex/project/cli-attachments/${scope.chatId}/${fileName}`
  bindCliWork(scope, 'native')
  setCliRegistry(scope, { chatId: scope.chatId, cycleId, fileName, filePath: '/stale', projectPath: '/p' })
  const resolved = { ...native(1000, false), registryId: cycleId, registryPath: filePath }
  receiveCliWork(scope, 'native', resolved)
  const first = readCliWork(scope).registry
  expect(first?.filePath).toBe(filePath)
  receiveCliWork(scope, 'native', resolved)
  expect(readCliWork(scope).registry).toBe(first)
})
