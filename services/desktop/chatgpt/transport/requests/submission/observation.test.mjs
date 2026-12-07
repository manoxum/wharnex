import test from 'node:test'
import assert from 'node:assert/strict'
import { ChatGPTSubmitCoordinator, submitWithoutReplay } from '../chatgpt-input.mjs'

const conversationURL = 'https://chatgpt.com/backend-api/f/conversation/prepare'

test('automatic submit never replays Enter when request observation times out', async () => {
  const coordinator = new ChatGPTSubmitCoordinator()
  let submitCount = 0

  const result = await submitWithoutReplay({
    beginObservation: () => coordinator.expect(17, { startTimeoutMs: 1 }),
    submit: () => { submitCount += 1 },
  })

  assert.equal(submitCount, 1)
  assert.deepEqual(result, {
    accepted: false,
    dispatched: true,
    requestId: '',
    observationError: 'No ChatGPT conversation POST was observed before the deadline',
  })
})

test('automatic submit propagates an asynchronous dispatch failure', async () => {
  const coordinator = new ChatGPTSubmitCoordinator()

  await assert.rejects(() => submitWithoutReplay({
    beginObservation: () => coordinator.expect(19, { startTimeoutMs: 5 }),
    submit: async () => { throw new Error('send button unavailable') },
  }), /send button unavailable/)
})

test('automatic submit still reports a confirmed observed request when available', async () => {
  const coordinator = new ChatGPTSubmitCoordinator()
  let submitCount = 0

  const result = await submitWithoutReplay({
    beginObservation: () => coordinator.expect(23, { startTimeoutMs: 100 }),
    submit: () => {
      submitCount += 1
      coordinator.onBeforeRequest({ id: 123, method: 'POST', webContentsId: 23, url: conversationURL })
    },
  })

  assert.equal(submitCount, 1)
  assert.deepEqual(result, { accepted: true, requestId: '123' })
})
