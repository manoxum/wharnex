import test from 'node:test'
import assert from 'node:assert/strict'
import { chatAgentLiveBundlePending } from './chat-agent-live-bundle-residency.mjs'

test('only a live bundle observation pins a Worker conversation between claims', () => {
  const waiting = (type, extras = {}) => ({ lastTask: { type }, lastResult: { status: 'waiting', ...extras } })
  assert.equal(chatAgentLiveBundlePending(waiting('AWAIT_RESPONSE')), true)
  assert.equal(chatAgentLiveBundlePending(waiting('TRANSLATE_MARKDOWN', { liveBundlePending: true })), false)
  assert.equal(chatAgentLiveBundlePending({ ...waiting('AWAIT_RESPONSE', { liveBundlePending: true }), error: 'worker failed' }), false)
  assert.equal(chatAgentLiveBundlePending({ lastTask: { type: 'AWAIT_RESPONSE' }, lastResult: { status: 'done', liveBundlePending: true } }), false)
})
