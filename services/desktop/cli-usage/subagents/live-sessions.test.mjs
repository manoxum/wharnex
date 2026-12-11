import test from 'node:test'
import assert from 'node:assert/strict'
import { liveSessionIds } from './live-sessions.mjs'

test('chats of one engine, profile and project share a process-table walk for a few seconds', async () => {
  let clock = 1000
  const calls = []
  const sweep = async (...scope) => { calls.push(scope); return [`id-${calls.length}`] }
  const options = { now: () => clock, sweep }
  assert.deepEqual(await liveSessionIds('codex', '/p', '/work', options), ['id-1'])
  assert.deepEqual(await Promise.all([liveSessionIds('codex', '/p', '/work', options), liveSessionIds('codex', '/p', '/work', options)]), [['id-1'], ['id-1']])
  assert.deepEqual(await liveSessionIds('codex', '/p', '/other', options), ['id-2'])
  assert.deepEqual(await liveSessionIds('claude', '/p', undefined, options), ['id-3'])
  clock += 3000
  assert.deepEqual(await liveSessionIds('codex', '/p', '/work', options), ['id-4'])
  assert.deepEqual(calls[0], ['codex', '/p', '/work'])
})

test('a failed walk is not remembered', async () => {
  let fail = true
  const sweep = async () => { if (fail) throw new Error('procfs'); return ['ok'] }
  const options = { now: () => 5000, sweep }
  await assert.rejects(liveSessionIds('codex', '/failing', '/work', options), /procfs/)
  fail = false
  assert.deepEqual(await liveSessionIds('codex', '/failing', '/work', options), ['ok'])
})
