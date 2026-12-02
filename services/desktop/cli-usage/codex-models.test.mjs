import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { readCodexModels } from './codex-models.mjs'

function fakeServer(data) {
  const messages = []
  const spawnProcess = () => {
    const child = new EventEmitter()
    child.stdout = new PassThrough()
    child.stdin = { write: (text) => {
      const message = JSON.parse(text)
      messages.push(message)
      if (message.method === 'initialize') child.stdout.write(`${JSON.stringify({ id: message.id, result: {} })}\n`)
      if (message.method === 'model/list') child.stdout.write(`${JSON.stringify({ id: message.id, result: { data } })}\n`)
    } }
    child.kill = () => {}
    return child
  }
  return { messages, spawnProcess }
}

test('returns model-supported reasoning efforts without exposing hidden or unknown values', async () => {
  const server = fakeServer([
    { id: 'gpt-5.6-luna', model: 'gpt-5.6-luna', displayName: 'GPT-5.6-Luna', isDefault: true, supportedReasoningEfforts: [{ reasoningEffort: 'medium' }, { reasoningEffort: 'max' }, { reasoningEffort: 'ultra' }, { reasoningEffort: 'max' }] },
    { id: 'gpt-5-codex', model: 'gpt-5-codex', displayName: 'GPT-5 Codex', supportedReasoningEfforts: [{ reasoningEffort: 'xhigh' }] },
    { id: 'hidden', model: 'hidden', hidden: true, supportedReasoningEfforts: [{ reasoningEffort: 'max' }] },
  ])
  const models = await readCodexModels('default', {
    home: `/tmp/wharnex-codex-models-${randomUUID()}`,
    spawnProcess: server.spawnProcess,
    binary: '/bin/codex',
  })
  assert.deepEqual(models, [
    { id: 'gpt-5.6-luna', label: 'GPT-5.6-Luna', isDefault: true, supportedReasoningEfforts: ['medium', 'max'] },
    { id: 'gpt-5-codex', label: 'GPT-5 Codex', supportedReasoningEfforts: ['xhigh'] },
  ])
  assert.deepEqual(server.messages.map((message) => message.method), ['initialize', 'initialized', 'model/list'])
  assert.deepEqual(server.messages.at(-1).params, { limit: 100 })
})
