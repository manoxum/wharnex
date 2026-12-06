import assert from 'node:assert/strict'
import test from 'node:test'
import { createChatGPTRequestComposer } from './composer.mjs'
import { createPromptPreparation } from './prepare.mjs'
import { createPreparedPromptSubmission } from '../submission/prepared.mjs'
import { throwIfChatGPTTransportAborted } from '../transport-preparation.mjs'

const bootstrap = 'Open the two ZIP parts and return response.zip.'
const request = { cacheKey: 'chat-1', requestId: 'req-1', sessionId: 'ses-1', text: 'Planner instructions', autoSubmit: true }
const conversationUrl = 'https://chatgpt.com/c/owned'

function fixture({ onSettle, beforeSubmit, refillWorks = true } = {}) {
  const controller = new AbortController()
  const wc = { id: 12, getURL: () => conversationUrl }
  const entry = { conversationTransportGeneration: 0, transportAbortSignal: controller.signal, view: { webContents: wc } }
  const target = { entry, wc, conversationUrl }
  const events = []
  const expected = new Map()
  let composer = ''
  let writes = 0
  const fill = async (value) => {
    writes += 1
    events.push('write')
    if (writes > 1 && !refillWorks) return false
    composer = value
    return true
  }
  const dependencies = {
    throwIfChatGPTTransportAborted,
    sanitizeChatCacheKey: (key) => key,
    durableWorkspaceChatID: (key) => key,
    authoritativeBundleFilename: () => 'response.zip',
    chatgptTransportModes: new Map(),
    normalizeChatGPTReasoningEffort: () => 'high',
    requireAutoSession: async () => {},
    retryableChatGPTPrompts: new Map(),
    canonicalChatGPTConversationURL: (value) => value,
    chatgptViews: new Map(),
    shouldAttachProjectContext: () => false,
    chatGPTConversationID: () => '',
    requestPreparationTimer: () => ({ phase: () => {} }),
    withRequestPreparationDeadline: async (_signal, work) => work(),
    materializeChatInput: async () => ({ archiveName: 'part-1.zip', uploadPaths: ['part-1.zip', 'part-2.zip'], bytes: 20 }),
    localChatInputBootstrap: () => bootstrap,
    targetChatGPTComposer: async () => target,
    syncChatGPTAffinityURL: () => {},
    verifyChatGPTDraft: async () => {},
    requireOwnedChatGPTEntry: (_key, ownedEntry) => ({ wc: ownedEntry.view.webContents }),
    executeChatGPTDOMScript: async (_key, _entry, _stage, value) => fill(value),
    evaluateChatGPTDOMWithDeadline: async (_wc, value) => fill(value),
    chatGPTFillComposerScript: (value) => value,
    pasteChatGPTFile: async (_entry, name) => {
      events.push(name)
      composer = ''
    },
    wait: async () => { events.push('settle'); onSettle?.(entry, controller) },
    chatInputSettleDelay: () => 1,
    chatGPTAssistantTurnCount: async () => 0,
    armExpectedChatGPTBundle: (key, requestId) => expected.set(key, { requestId }),
    disarmExpectedChatGPTBundle: (key) => expected.delete(key),
    submitChatGPTDraft: async (_key, _entry, _url, preparedTarget, options) => {
      assert.equal(preparedTarget.entry, target.entry)
      assert.equal(preparedTarget.wc, target.wc)
      beforeSubmit?.(entry)
      await options.beforeDispatch()
      events.push('submit')
      assert.equal(composer, bootstrap)
      return { accepted: true }
    },
    waitForSubmittedChatGPTConversation: async () => conversationUrl,
    persistWorkspaceChatRemoteBestEffort: async () => {},
    enqueueChatAgentFollowups: async () => ({ task_id: 'await-response-1' }),
    expectedChatGPTBundles: expected,
    preparedChatGPTDrafts: new Map(),
    touchChatGPTEntry: () => {},
  }
  dependencies.stageChatGPTRequestComposer = createChatGPTRequestComposer(dependencies)
  return {
    ...createPromptPreparation(dependencies), ...createPreparedPromptSubmission(dependencies),
    entry, events, expected, composer: () => composer,
  }
}

test('the WHX planner restores its bootstrap after the last upload before submitting and arming durable supervision', async () => {
  const f = fixture()
  const result = await f.preparePromptForChatGPT(request)
  assert.equal(result.submitted, true)
  assert.equal(result.conversationUrl, conversationUrl)
  assert.deepEqual(f.events, ['write', 'part-1.zip', 'part-2.zip', 'settle', 'write', 'submit'])
  assert.equal(f.expected.get(request.cacheKey)?.mainRequestTaskId, 'await-response-1')
})

test('confirm-before-send leaves the fully prepared composer for the human', async () => {
  const f = fixture()
  const result = await f.preparePromptForChatGPT({ ...request, autoSubmit: false })
  assert.equal(result.submitted, false)
  assert.equal(f.composer(), bootstrap)
  assert.deepEqual(f.events, ['write', 'part-1.zip', 'part-2.zip', 'settle', 'write'])
  assert.equal(f.expected.size, 0)
  await f.submitPreparedChatGPTDraft(request.cacheKey, f.entry)
  assert.equal(f.events.at(-1), 'submit')
})

for (const [name, options, error] of [
  ['composer loss after upload', { refillWorks: false }, /restaurar o texto de abertura/],
  ['reload during upload', { onSettle: (entry) => { entry.conversationTransportGeneration += 1 } }, /conversa do ChatGPT mudou/],
  ['cancellation during upload', { onSettle: (_entry, controller) => controller.abort() }, /WHARNEX_REQUEST_CANCELLED/],
  ['reload before dispatch', { beforeSubmit: (entry) => { entry.conversationTransportGeneration += 1 } }, /conversa do ChatGPT mudou/],
]) {
  test(`WHX does not submit or leave an armed response after ${name}`, async () => {
    const f = fixture(options)
    await assert.rejects(f.preparePromptForChatGPT(request), error)
    assert.ok(!f.events.includes('submit'))
    assert.equal(f.expected.size, 0)
    if (options.onSettle) assert.equal(f.events.filter((event) => event === 'write').length, 1)
  })
}

test('confirmation refuses a draft from the previous document even on the same URL', async () => {
  const f = fixture()
  await f.preparePromptForChatGPT({ ...request, autoSubmit: false })
  f.entry.conversationTransportGeneration += 1
  await assert.rejects(f.submitPreparedChatGPTDraft(request.cacheKey, f.entry), /conversa do ChatGPT mudou/)
  assert.ok(!f.events.includes('submit'))
})

test('confirmation refuses a draft from a replaced browser view on the same URL', async () => {
  const f = fixture()
  await f.preparePromptForChatGPT({ ...request, autoSubmit: false })
  f.entry.view.webContents = { id: 13, getURL: () => conversationUrl }
  await assert.rejects(f.submitPreparedChatGPTDraft(request.cacheKey, f.entry), /conversa do ChatGPT mudou/)
  assert.ok(!f.events.includes('submit'))
})
