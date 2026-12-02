import { expect, it } from 'vitest'
import { beginCliWorkRequest, bindCliWork, readCliWork, receiveCliWork } from './store'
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
