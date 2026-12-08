import test from 'node:test'
import assert from 'node:assert/strict'
import { transcript } from './transcript.mjs'

test('claude transcript reports the latest model and effort of the agent', () => {
  const rows = [
    { type: 'user', message: { content: 'tarefa' }, timestamp: 't1' },
    { type: 'assistant', message: { model: 'claude-sonnet-5-5', stop_reason: 'tool_use', content: [] }, effort: 'high', timestamp: 't2' },
    { type: 'assistant', message: { model: '<synthetic>', content: [] }, timestamp: 't3' },
  ]
  const turns = transcript(rows, 'claude')
  assert.equal(turns.model, 'claude-sonnet-5-5')
  assert.equal(turns.effort, 'high')
})

test('codex transcript reads model and effort from turn_context', () => {
  const turns = transcript([{ type: 'turn_context', payload: { model: 'gpt-6-luna', effort: 'low' } }], 'codex')
  assert.equal(turns.model, 'gpt-6-luna')
  assert.equal(turns.effort, 'low')
})
