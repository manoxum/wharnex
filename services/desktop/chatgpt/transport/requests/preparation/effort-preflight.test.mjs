import test from 'node:test'
import assert from 'node:assert/strict'
import { createPromptPreparation } from './prepare.mjs'
import { ensureChatGPTReasoningEffort } from '../../../dom/chatgpt-effort.mjs'

function fixture(preflight) {
  const events = []
  const target = { entry: {}, wc: {}, conversationUrl: '' }
  const expectedChatGPTBundles = new Map()
  const context = {
    throwIfChatGPTTransportAborted: () => {},
    sanitizeChatCacheKey: (value) => value,
    durableWorkspaceChatID: (key) => key,
    authoritativeBundleFilename: () => 'response.zip',
    chatgptTransportModes: new Map(),
    normalizeChatGPTReasoningEffort: () => 'high',
    requireAutoSession: async () => {},
    retryableChatGPTPrompts: new Map(),
    canonicalChatGPTConversationURL: () => '',
    chatgptViews: new Map(),
    shouldAttachProjectContext: () => false,
    chatGPTConversationID: () => '',
    requestPreparationTimer: () => ({ phase: () => {} }),
    withRequestPreparationDeadline: (_signal, work) => work(),
    materializeChatInput: async () => ({ archiveName: 'input.zip', uploadPaths: ['input.zip'], bytes: 1 }),
    localChatInputBootstrap: () => 'bootstrap',
    targetChatGPTComposer: async () => target,
    verifyChatGPTDraft: async () => { events.push('preflight'); return preflight() },
    syncChatGPTAffinityURL: () => {},
    preparedChatGPTDrafts: new Map(),
    stageChatGPTRequestComposer: async (_key, _entry, input) => {
      events.push(['stage', ...input.uploadPaths])
      return () => {}
    },
    chatGPTAssistantTurnCount: async () => 0,
    armExpectedChatGPTBundle: (key, requestId) => {
      events.push('arm')
      expectedChatGPTBundles.set(key, { requestId })
    },
    submitChatGPTDraft: async () => { await preflight(); events.push('submit') },
    waitForSubmittedChatGPTConversation: async () => 'https://chatgpt.com/c/owned',
    persistWorkspaceChatRemoteBestEffort: async () => {},
    enqueueChatAgentFollowups: async () => { events.push('supervise'); return { task_id: 'await' } },
    expectedChatGPTBundles,
    touchChatGPTEntry: () => {},
  }
  const { preparePromptForChatGPT } = createPromptPreparation(context)
  return { send: () => preparePromptForChatGPT({ cacheKey: 'chat', sessionId: 'session', requestId: 'req', text: 'input', autoSubmit: true }), events }
}

test('an unknown reasoning control fails before composer fill, file selection and response arming', async () => {
  const error = Object.assign(new Error('effort-level-unknown'), { retryTransport: false })
  const { send, events } = fixture(() => { throw error })
  await assert.rejects(send(), (failure) => failure === error)
  assert.deepEqual(events, ['preflight'])
})

for (const effort of ['extra-high', 'pro']) {
  test(`the automatic ZIP is staged and submitted once with the verified ${effort} mode`, async () => {
    const { send, events } = fixture(() => ensureChatGPTReasoningEffort({
      target: 'high',
      observe: async () => ({ ok: true, effort }),
      cycle: async () => assert.fail('the verified provider mode must be retained'),
    }))
    const result = await send()
    assert.equal(result.submitted, true)
    assert.equal(result.attachmentCount, 1)
    assert.deepEqual(events, ['preflight', ['stage', 'input.zip'], 'arm', 'submit', 'supervise'])
  })
}
