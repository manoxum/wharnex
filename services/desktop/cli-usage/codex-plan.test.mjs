import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { forgetCodexPlans, readCodexPlan } from './codex-plan.mjs'

/** A fake `codex app-server`: answers initialize and account/read like the real one, including the fields that must be dropped. */
function fakeServer({ planType = 'plus', answer = true } = {}) {
  const calls = []
  const messages = []
  const spawnProcess = (file, args, options) => {
    calls.push({ file, args, home: options.env.CODEX_HOME })
    const child = new EventEmitter()
    child.stdout = new PassThrough(); child.killed = false
    child.stdin = { write: (text) => {
      const message = JSON.parse(text)
      messages.push(message.method)
      if (message.method === 'initialize') child.stdout.write(`${JSON.stringify({ id: message.id, result: {} })}\n`)
      if (answer && message.method === 'account/read') child.stdout.write(`${JSON.stringify({ id: message.id, result: { account: { type: 'chatgpt', email: 'secret@example.com', planType, workspaceName: 'Acme' } } })}\n`)
    } }
    child.kill = () => { child.killed = true }
    return child
  }
  return { spawnProcess, calls, messages }
}

test('asks the CLI for the plan with the account home and keeps only the plan name', async () => {
  forgetCodexPlans()
  const { spawnProcess, calls, messages } = fakeServer()
  const plan = await readCodexPlan('/h/acc', { spawnProcess, binary: '/bin/codex' })
  assert.equal(plan, 'plus')
  assert.deepEqual(calls, [{ file: '/bin/codex', args: ['app-server'], home: '/h/acc' }])
  assert.deepEqual(messages, ['initialize', 'initialized', 'account/read'])
  assert.equal(JSON.stringify(plan).includes('secret'), false)
})

test('caches the answer so refreshes do not spawn the CLI again', async () => {
  forgetCodexPlans()
  const { spawnProcess, calls } = fakeServer({ planType: 'pro' })
  const options = { spawnProcess, binary: '/bin/codex', now: 1_000 }
  await readCodexPlan('/h/a', options)
  await readCodexPlan('/h/a', { ...options, now: 1_000 + 5 * 60_000 })
  assert.equal(calls.length, 1)
  await readCodexPlan('/h/a', { ...options, now: 1_000 + 11 * 60_000 })
  assert.equal(calls.length, 2)
})

test('a CLI that never answers or is missing yields no plan instead of hanging', async () => {
  forgetCodexPlans()
  const silent = fakeServer({ answer: false })
  assert.equal(await readCodexPlan('/h/silent', { spawnProcess: silent.spawnProcess, binary: '/bin/codex', timeoutMs: 30 }), undefined)
  forgetCodexPlans()
  assert.equal(await readCodexPlan('/h/missing', { binary: '', env: { PATH: '', HOME: '/nonexistent' }, timeoutMs: 200 }), undefined)
})

test('a plan name that is not a plain identifier is refused', async () => {
  forgetCodexPlans()
  const { spawnProcess } = fakeServer({ planType: '../../etc' })
  assert.equal(await readCodexPlan('/h/bad', { spawnProcess, binary: '/bin/codex' }), undefined)
})
