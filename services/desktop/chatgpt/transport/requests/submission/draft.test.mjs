import test from 'node:test'
import assert from 'node:assert/strict'
import { createChatGPTDraftSubmission } from './draft.mjs'

function fixture({ currentURL = 'https://chatgpt.com/c/owned', effortFails = false, cooldown = 0, modelCheck, sendResults = [true], onWait, submission = { accepted: true, requestId: 'req' } } = {}) {
  const events = []
  const wc = {
    id: 7, getURL: () => currentURL,
    executeJavaScript: async () => {
      const outcome = sendResults.shift() ?? false
      if (outcome instanceof Error) throw outcome
      events.push(outcome ? 'click' : 'unavailable')
      return outcome
    },
  }
  const entry = { reasoningEffort: 'high', affinity: {} }
  const { submitChatGPTDraft, verifyChatGPTDraft } = createChatGPTDraftSubmission({
    chatAgentWorkerActivity: { set: (phase) => events.push(phase) },
    targetChatGPTComposer: async () => ({ entry, wc }),
    normalizeChatGPTReasoningEffort: (value) => value,
    canonicalChatGPTConversationURL: (value) => value,
    sameConversationURL: (left, right) => left === right,
    ensureChatGPTReasoningEffort: async () => {
      if (effortFails) throw new Error('effort unavailable')
      return { effort: 'high', changed: false, cycles: 0 }
    },
    executeChatGPTDOMScript: async () => ({}),
    reasoningEffortStateScript: () => 'effort-state', CHATGPT_BEHAVIOR: {},
    requireOwnedChatGPTEntry: () => ({ wc }),
    stepChatGPTReasoningEffortToward: async () => {},
    markChatGPTAffinitySubmitted: () => events.push('affinity'),
    submitWithoutReplay: async ({ beforeSubmit, beginObservation, submit }) => {
      await beforeSubmit()
      beginObservation()
      await submit()
      return submission
    },
    chatAgentRateLimitDelayMs: () => typeof cooldown === 'function' ? cooldown() : cooldown,
    ChatGPTRateLimitDeferral: class extends Error {},
    chatGPTSubmissions: { expect: () => events.push('observe') },
    chatGPTSubmitScript: () => 'submit-script',
    ensureSelectedChatGPTModel: modelCheck,
    wait: async () => onWait?.(entry),
  })
  return { submitChatGPTDraft, verifyChatGPTDraft, events }
}

test('a dispatched send without an observed POST keeps processing and records informational evidence', async (t) => {
  const info = t.mock.method(console, 'info', () => {})
  const warn = t.mock.method(console, 'warn', () => {})
  const submission = { accepted: false, dispatched: true, observationError: 'No ChatGPT conversation POST was observed before the deadline' }
  const { submitChatGPTDraft, events } = fixture({ submission })
  assert.equal(await submitChatGPTDraft('chat'), submission)
  assert.deepEqual(events, ['submitting', 'affinity', 'observe', 'click', 'processing'])
  assert.match(info.mock.calls[0].arguments[0], /dispatched-unconfirmed.*continuing supervision without replay/)
  assert.equal(warn.mock.callCount(), 0)
})

test('draft submission verifies conversation before observation and sends once', async () => {
  const { submitChatGPTDraft, events } = fixture()
  assert.deepEqual(await submitChatGPTDraft('chat', undefined, 'https://chatgpt.com/c/owned'), { accepted: true, requestId: 'req' })
  assert.deepEqual(events, ['submitting', 'affinity', 'observe', 'click', 'processing'])

  const moved = fixture({ currentURL: 'https://chatgpt.com/c/other' })
  await assert.rejects(moved.submitChatGPTDraft('chat', undefined, 'https://chatgpt.com/c/owned'), /conversa ChatGPT mudou/)
  assert.deepEqual(moved.events, ['submitting'])
})

test('a temporarily unavailable send control can settle without reupload or duplicate click', async () => {
  const { submitChatGPTDraft, events } = fixture({ sendResults: [false, false, true, true] })
  await submitChatGPTDraft('chat')
  assert.deepEqual(events, ['submitting', 'affinity', 'observe', 'unavailable', 'unavailable', 'click', 'processing'])
})

test('a replaced composer or newly suspended worker stops before another send attempt', async () => {
  const moved = fixture({ sendResults: [false, true], onWait: (entry) => { entry.conversationTransportGeneration = 1 } })
  await assert.rejects(moved.submitChatGPTDraft('chat'), /conversa do ChatGPT mudou/)
  assert.equal(moved.events.includes('click'), false)

  let cooldown = 0
  const suspended = fixture({ sendResults: [false, true], cooldown: () => cooldown, onWait: () => { cooldown = 100 } })
  await assert.rejects(suspended.submitChatGPTDraft('chat', undefined, '', undefined, { rateLimitExempt: false }), Error)
  assert.equal(suspended.events.includes('click'), false)
})

test('a permanently unavailable send is bounded and a rejected dispatch is never replayed', async () => {
  const missing = fixture({ sendResults: [] })
  await assert.rejects(missing.submitChatGPTDraft('chat'), /send button is unavailable/)
  assert.equal(missing.events.filter((event) => event === 'unavailable').length, 10)

  const failed = fixture({ sendResults: [new Error('ambiguous renderer failure'), true] })
  await assert.rejects(failed.submitChatGPTDraft('chat'), /ambiguous renderer failure/)
  assert.equal(failed.events.includes('click'), false)
})

test('effort preflight verifies the owned draft without dispatch, affinity mutation or network observation', async () => {
  const { verifyChatGPTDraft, events } = fixture()
  const target = { entry: { reasoningEffort: 'high' }, wc: { getURL: () => 'https://chatgpt.com/c/owned' }, conversationUrl: 'https://chatgpt.com/c/owned' }
  assert.equal((await verifyChatGPTDraft('chat', target)).effort, 'high')
  assert.deepEqual(events, [])
})

test('requested effort and provider cooldown fail before a network observation', async () => {
  const strict = fixture({ effortFails: true })
  await assert.rejects(strict.submitChatGPTDraft('chat'), /effort unavailable/)
  assert.deepEqual(strict.events, ['submitting'])

  const paused = fixture({ cooldown: 100 })
  await assert.rejects(paused.submitChatGPTDraft('chat', undefined, '', undefined, { rateLimitExempt: false }), Error)
  assert.deepEqual(paused.events, ['submitting', 'affinity'])
})


test('stored model is applied during preflight and a changed selection blocks submission before network observation', async () => {
  const checks = []
  const f = fixture({ modelCheck: async (_key, _entry, options) => {
    checks.push(options.allowChange)
    if (!options.allowChange) throw Object.assign(new Error('model-changed-before-submit'), { retryTransport: false })
  } })
  const target = { entry: { reasoningEffort: 'high' }, wc: { getURL: () => 'https://chatgpt.com/c/owned' }, conversationUrl: 'https://chatgpt.com/c/owned' }
  await f.verifyChatGPTDraft('chat', target)
  await assert.rejects(f.submitChatGPTDraft('chat'), /model-changed-before-submit/)
  assert.deepEqual(checks, [true, false])
  assert.deepEqual(f.events, ['submitting'])
})
