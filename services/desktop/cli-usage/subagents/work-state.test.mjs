import test from 'node:test'
import assert from 'node:assert/strict'
import { sessionWork } from './work-state.mjs'
const event = (type, values = {}, timestamp = '2026-12-02T15:00:00Z') => ({ type: 'event_msg', timestamp, payload: { type, ...values } })
const plan = (items) => ({ type: 'response_item', timestamp: '2026-12-02T15:01:00Z', payload: { type: 'function_call', name: 'update_plan', arguments: JSON.stringify({ plan: items }) } })
test('Codex tracks native tasks, completion and a fresh cycle without reading reasoning as summary', () => {
  const first = [event('task_started'), plan([{ step: 'Fix login', status: 'completed' }, { step: 'Verify', status: 'in_progress' }]),
    { type: 'response_item', payload: { type: 'reasoning', text: 'private' } }, event('task_complete', { last_agent_message: 'Login fixed; verification pending.' })]
  const result = sessionWork(first, 'codex')
  assert.equal(result.state, 'idle'); assert.equal(result.completed, true)
  assert.equal(result.tasks[1].status, 'in_progress'); assert.equal(result.summary, 'Login fixed; verification pending.')
  const next = sessionWork([...first, event('task_started', {}, '2026-12-02T16:00:00Z')], 'codex')
  assert.equal(next.state, 'working'); assert.equal(next.completed, false); assert.deepEqual(next.tasks, []); assert.equal(next.summary, '')
})
test('an interrupted turn retains pending tasks when work resumes', () => {
  const result = sessionWork([event('task_started'), plan([{ step: 'Pending work', status: 'pending' }]), event('turn_aborted'), event('task_started')], 'codex')
  assert.equal(result.tasks[0].title, 'Pending work'); assert.equal(result.completed, false)
})
test('Claude TodoWrite and Task tools supply task statuses; end_turn closes the cycle', () => {
  const result = sessionWork([
    { type: 'user', timestamp: '2026-12-02T15:00:00Z', message: { content: 'Implement this' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'TodoWrite', input: { todos: [{ content: 'Old task', status: 'completed' }] } }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'TaskCreate', id: 'call-a', input: { subject: 'New task' } }] } },
    { type: 'user', toolUseResult: { task: { id: '5' } }, message: { content: [{ type: 'tool_result', tool_use_id: 'call-a' }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'TaskUpdate', input: { taskId: '5', status: 'completed' } }] } },
    { type: 'assistant', timestamp: '2026-12-02T15:01:00Z', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Done and tested.' }, { type: 'thinking', thinking: 'private' }] } },
  ], 'claude')
  assert.equal(result.state, 'idle'); assert.equal(result.summary, 'Done and tested.')
  assert.equal(result.tasks.find((task) => task.id === '5').status, 'completed')
})
