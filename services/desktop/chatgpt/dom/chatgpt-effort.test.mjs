import test from 'node:test'
import assert from 'node:assert/strict'
import { ensureChatGPTReasoningEffort, normalizeChatGPTReasoningEffort } from './chatgpt-effort.mjs'

test('reasoning effort accepts only the three levels observed on ChatGPT', () => {
  for (const level of ['instant', 'medium', 'high']) assert.equal(normalizeChatGPTReasoningEffort(level), level)
  assert.equal(normalizeChatGPTReasoningEffort(''), 'high')
  assert.throws(() => normalizeChatGPTReasoningEffort('light'), /Unsupported/)
  assert.throws(() => normalizeChatGPTReasoningEffort('extra-high'), /Unsupported/)
  assert.throws(() => normalizeChatGPTReasoningEffort('pro'), /Unsupported/)
})

test('reasoning effort does nothing when the composer already matches', async () => {
  let cycles = 0
  const result = await ensureChatGPTReasoningEffort({
    target: 'instant', observe: async () => ({ ok: true, effort: 'instant' }),
    cycle: async () => { cycles += 1 }, wait: async () => {},
  })
  assert.deepEqual(result, { effort: 'instant', changed: false, cycles: 0 })
  assert.equal(cycles, 0)
})

test('reasoning effort cycles through the bounded structural state until verified', async () => {
  const states = ['high', 'instant', 'medium']
  let index = 0
  const result = await ensureChatGPTReasoningEffort({
    target: 'medium', observe: async () => ({ ok: true, effort: states[index] }),
    cycle: async () => { index += 1 }, wait: async () => {},
  })
  assert.deepEqual(result, { effort: 'medium', changed: true, cycles: 2 })
})

test('reasoning effort fails closed on an absent control or a cycle that has no effect', async () => {
  await assert.rejects(() => ensureChatGPTReasoningEffort({
    target: 'high', observe: async () => ({ ok: false, state: 'effort-control-unavailable' }), cycle: async () => {},
  }), /effort-control-unavailable/)
  await assert.rejects(() => ensureChatGPTReasoningEffort({
    target: 'instant', observe: async () => ({ ok: true, effort: 'high' }), cycle: async () => {}, wait: async () => {},
  }), /did not reach instant after bounded cycling/)
})

test('High preserves a provider-selected Extra High or Pro effort without changing the model', async () => {
  for (const effort of ['extra-high', 'pro']) {
    const result = await ensureChatGPTReasoningEffort({
      target: 'high', observe: async () => ({ ok: true, effort }),
      cycle: async () => assert.fail('preserving the selected mode must be passive'),
    })
    assert.deepEqual(result, { effort: 'high', observedEffort: effort, changed: false, cycles: 0 })
  }
  await assert.rejects(ensureChatGPTReasoningEffort({
    target: 'medium', observe: async () => ({ ok: true, effort: 'pro' }),
    cycle: async () => assert.fail('a lower setting must not silently replace Pro'),
  }), (error) => error.retryTransport === false && /set to Pro/.test(error.message))
})

test('preflight waits briefly for a remount but stops on unknown or persistently unavailable controls', async () => {
  let observations = 0
  const options = {
    target: 'high', waitForControl: true, wait: async () => {},
    cycle: async () => assert.fail('observing readiness must not activate the control'),
  }
  const result = await ensureChatGPTReasoningEffort({
    ...options,
    observe: async () => ++observations < 3
      ? { ok: false, state: 'effort-composer-unavailable' }
      : { ok: true, effort: 'pro' },
  })
  assert.equal(result.observedEffort, 'pro')
  assert.equal(observations, 3)

  for (const [state, expected] of [['effort-level-unknown', 1], ['effort-control-unavailable', 4]]) {
    observations = 0
    await assert.rejects(ensureChatGPTReasoningEffort({
      ...options, observe: async () => { observations += 1; return { ok: false, state } },
    }), new RegExp(state))
    assert.equal(observations, expected)
  }
})
