import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import os from 'node:os'
import { Worker } from 'node:worker_threads'
import { once } from 'node:events'
import { createSubagentReader } from './reader.mjs'
import { shouldRecord } from './index.mjs'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('serves consecutive reads from one resident worker and retires it when idle', async (t) => {
  const reader = createSubagentReader({ idleMs: 50 })
  t.after(() => reader.close())
  const invalid = { engine: 'claude', accountId: 'default', sessionId: 'not-a-session' }
  await assert.rejects(reader.read(invalid), /Não foi possível ler os subagentes/)
  await assert.rejects(reader.read(invalid), /Não foi possível ler os subagentes/)
  assert.equal(reader.stats().spawned, 1)
  await wait(150)
  assert.equal(reader.stats().resident, false)
  await assert.rejects(reader.read(invalid))
  assert.equal(reader.stats().spawned, 2)
})

test('a read that overruns its deadline retires the stuck worker for the next read', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'wharnex-reader-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const stuck = path.join(dir, 'stuck.mjs')
  await writeFile(stuck, "import { parentPort } from 'node:worker_threads'\nparentPort.on('message', () => {})\n")
  const reader = createSubagentReader({ timeoutMs: 40, workerUrl: pathToFileURL(stuck) })
  t.after(() => reader.close())
  await assert.rejects(reader.read({}), /excedeu o tempo/)
  assert.deepEqual({ resident: reader.stats().resident, pending: reader.stats().pending }, { resident: false, pending: 0 })
  await assert.rejects(reader.read({}), /excedeu o tempo/)
  assert.equal(reader.stats().spawned, 2)
})

test('records an operational outcome only when it changes', () => {
  const memory = new Map()
  assert.equal(shouldRecord('claude:s:work', 'read:0', memory), true)
  assert.equal(shouldRecord('claude:s:work', 'read:0', memory), false)
  assert.equal(shouldRecord('claude:s:work', 'read:1', memory), true)
  assert.equal(shouldRecord('claude:s:list', 'read:1', memory), true)
})

test('still answers a Desktop that spawns one worker per read with the request as workerData', async () => {
  // A running Desktop keeps its loaded spawner but re-reads worker.mjs on every spawn after an in-place update.
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { request: { engine: 'claude', sessionId: 'not-a-session' } } })
  try {
    const [reply] = await Promise.race([once(worker, 'message'), wait(5000).then(() => { throw new Error('legacy spawn received no reply') })])
    assert.equal(reply.ok, false)
    assert.match(reply.message, /Não foi possível ler os subagentes/)
  } finally { await worker.terminate() }
})
