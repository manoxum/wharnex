import test from 'node:test'
import assert from 'node:assert/strict'
import { traceRecovery } from './trace.mjs'

test('recovery traces correlate fixed metadata and never include request prose, paths or errors', async () => {
  const lines = [], logger = { info: (line) => lines.push(line) }
  const query = { recoverOwner: true, chatId: '01a23af4-d922-7272-b09a-da4119aa4483', sessionId: '01a23af4-d922-7272-b09a-da4119aa4484', engine: 'codex', accountId: 'default', projectPath: '/private', prompt: 'private prose' }
  const result = { terminal_id: 'pty_original' }
  assert.equal(await traceRecovery(query, async () => result, logger), result)
  assert.deepEqual(lines, [
    '[cli-recovery] chat=01a23af4-d922-7272-b09a-da4119aa4483 session=01a23af4-d922-7272-b09a-da4119aa4484 engine=codex account=default outcome=checking',
    '[cli-recovery] chat=01a23af4-d922-7272-b09a-da4119aa4483 session=01a23af4-d922-7272-b09a-da4119aa4484 engine=codex account=default outcome=reattach',
  ])
  await assert.rejects(traceRecovery({ ...query, chatId: 'injected secret' }, async () => { throw new Error('private error') }, logger))
  assert.ok(lines.at(-1).includes('chat=unknown'))
  assert.ok(lines.every((line) => !/private|secret|injected/.test(line)))
})
test('broken operational logging cannot prevent recovery and ordinary polling stays quiet', async () => {
  const logger = { info() { throw new Error('logger broken') } }
  assert.equal(await traceRecovery({ recoverOwner: true }, async () => 'ok', logger), 'ok')
  let calls = 0
  assert.equal(await traceRecovery({}, async () => 'poll', { info() { calls++ } }), 'poll')
  assert.equal(calls, 0)
})
