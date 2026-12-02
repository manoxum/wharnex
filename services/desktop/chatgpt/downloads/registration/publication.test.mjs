import test from 'node:test'
import assert from 'node:assert/strict'
import { createChatGPTDownloadPublication } from './publication.mjs'

function publicationHarness() {
  const sent = []
  const handlers = createChatGPTDownloadPublication({
    sendToChatGPTKey: (...args) => sent.push(args),
    sanitizeChatCacheKey: (key) => key,
    parseBundleName: () => null,
    path: { basename: (name) => name.split('/').at(-1) },
    wharnessBundleRequestIdFromFilename: (name) => name === 'late.zip' ? 'old-request' : '',
    expectedChatGPTBundles: new Map([['chat-1', { requestId: 'new-request' }]]),
  })
  return { ...handlers, sent }
}

test('bundle publication separates window routing from durable chat ownership', () => {
  const { publishBundleDownload, sent } = publicationHarness()
  const payload = { cacheKey: '', filename: 'whx_bundle_res_other_req.zip' }
  publishBundleDownload(payload, 'visible-chat')
  assert.deepEqual(sent[0], ['visible-chat', 'wharness:chatgpt:bundle-downloaded', payload])
  assert.equal(payload.cacheKey, '')
})

test('late bundle errors retain their filename request ID', () => {
  const { publishBundleDownloadError, sent } = publicationHarness()
  publishBundleDownloadError('failure', 'late.zip', 'chat-1')
  assert.equal(sent[0][2].requestId, 'old-request')
})
