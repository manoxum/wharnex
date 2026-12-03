import test from 'node:test'
import assert from 'node:assert/strict'
import { createUsageSampler } from './sampling.mjs'

test('coalesces concurrent callers, expires samples and retries failures', async () => {
  let calls = 0, clock = 0
  const sample = createUsageSampler(async () => { calls++; if (calls === 2) throw new Error('offline'); return { today: calls } }, { now: () => clock, ttl: 5 })
  const query = { engine: 'codex', accountId: 'default' }
  await Promise.all(Array.from({ length: 30 }, () => sample(query)))
  assert.equal(calls, 1)
  await sample(query)
  assert.equal(calls, 1)
  clock = 6
  await assert.rejects(sample(query), /offline/)
  assert.deepEqual(await sample(query), { today: 3 })
  await assert.rejects(sample({ engine: 'shell', accountId: 'default' }), /desconhecido/)
  assert.equal(calls, 3)
})

test('logout invalidation forces a fresh account read', async () => {
  let calls = 0
  const sample = createUsageSampler(async () => ++calls)
  const query = { engine: 'claude', accountId: 'default' }
  assert.equal(await sample(query), 1)
  sample.invalidate(query)
  assert.equal(await sample(query), 2)
})
