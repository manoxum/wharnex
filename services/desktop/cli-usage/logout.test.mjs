import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { logoutCli } from './logout.mjs'

const ID = 'account-123e4567-e89b-12d3-a456-426614174000'
function fake(code = 0, { silent = false } = {}) {
  const calls = []
  const spawnProcess = (file, args, options) => {
    calls.push({ file, args, env: options.env })
    const child = new EventEmitter(); child.kill = () => {}
    if (!silent) setImmediate(() => child.emit('exit', code))
    return child
  }
  return { spawnProcess, calls }
}

test('Codex logs out through its own command inside the account home', async () => {
  const { spawnProcess, calls } = fake()
  assert.deepEqual(await logoutCli({ engine: 'codex', accountId: ID }, { spawnProcess, binary: '/bin/codex', home: '/h', env: {} }), { ok: true })
  assert.deepEqual(calls[0].args, ['logout'])
  assert.equal(calls[0].env.CODEX_HOME, `/h/.wharnex/codex/${ID}`)
})

test('Claude Code uses `auth logout`, and its default account keeps the CLI\'s own home', async () => {
  const named = fake(); await logoutCli({ engine: 'claude', accountId: ID }, { spawnProcess: named.spawnProcess, binary: '/bin/claude', home: '/h', env: {} })
  assert.deepEqual(named.calls[0].args, ['auth', 'logout'])
  assert.equal(named.calls[0].env.CLAUDE_CONFIG_DIR, `/h/.wharnex/claude/${ID}`)
  const base = fake(); await logoutCli({ engine: 'claude', accountId: 'default' }, { spawnProcess: base.spawnProcess, binary: '/bin/claude', home: '/h', env: {} })
  assert.equal(base.calls[0].env.CLAUDE_CONFIG_DIR, undefined)
})

test('reports a failing, a missing or a hanging CLI instead of pretending it worked', async () => {
  assert.deepEqual(await logoutCli({ engine: 'codex', accountId: 'default' }, { ...fake(1), binary: '/bin/codex', env: {} }), { ok: false, reason: 'failed' })
  assert.deepEqual(await logoutCli({ engine: 'codex', accountId: 'default' }, { binary: '', env: { PATH: '' }, home: '/nonexistent' }), { ok: false, reason: 'cli-missing' })
  assert.deepEqual(await logoutCli({ engine: 'codex', accountId: 'default' }, { ...fake(0, { silent: true }), binary: '/bin/codex', timeoutMs: 20, env: {} }), { ok: false, reason: 'timeout' })
})

test('forged engines and account ids are refused before anything runs', async () => {
  const { spawnProcess, calls } = fake()
  await assert.rejects(logoutCli({ engine: 'bash', accountId: 'default' }, { spawnProcess, binary: '/bin/x' }), /desconhecido/)
  await assert.rejects(logoutCli({ engine: 'codex', accountId: '../..' }, { spawnProcess, binary: '/bin/x' }), /inválida/)
  assert.equal(calls.length, 0)
})
