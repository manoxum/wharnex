import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { cliHome } from './homes.mjs'
import { readCliUsage } from './read.mjs'
import { registerCliUsageIPC } from './ipc.mjs'
import { listCliAccounts } from './accounts.mjs'

const NOW = Date.parse('2026-12-01T20:00:00')
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'
const tmp = () => mkdtemp(path.join(os.tmpdir(), 'whx-usage-'))
const jsonl = (rows) => `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`

async function codexHome(root) {
  const dir = path.join(root, 'sessions', '2026', '12', '01')
  await mkdir(dir, { recursive: true })
  const count = (total, at, used) => ({ timestamp: at, type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { total_tokens: total } },
    rate_limits: { plan_type: 'plus', primary: { used_percent: used, window_minutes: 300, resets_at: 1796168418 }, secondary: { used_percent: 97, window_minutes: 10080, resets_at: 1796305349 } } } })
  await writeFile(path.join(dir, 'rollout-a.jsonl'), jsonl([{ type: 'session_meta' }, count(100, '2026-12-01T10:00:00Z', 1), count(1000, '2026-12-01T11:00:00Z', 12.5)]))
  await writeFile(path.join(dir, 'rollout-b.jsonl'), jsonl([count(500, '2026-12-01T09:00:00Z', 3)]))
  await writeFile(path.join(root, 'auth.json'), '{"secret":"never read"}')
}

test('Codex usage sums each session once per day and reports the newest rate limits', async () => {
  const home = await tmp(); await codexHome(home)
  const usage = await readCliUsage({ engine: 'codex', accountId: 'default' }, { now: NOW, env: { CODEX_HOME: home }, codexPlan: { binary: '' } })
  assert.equal(usage.loggedIn, true)
  assert.deepEqual(usage.plan, { id: 'plus' })
  assert.equal(usage.today, 1500)
  assert.equal(usage.last30d, 1500)
  assert.deepEqual(usage.limits.primary, { usedPercent: 12.5, windowMinutes: 300, resetsAt: 1796168418 })
  assert.equal(usage.limits.secondary.usedPercent, 97)
  assert.equal(JSON.stringify(usage).includes('never read'), false)
})

test('Claude usage counts every message once and splits cache reads', async () => {
  const home = await tmp()
  const dir = path.join(home, 'projects', '-p'); await mkdir(dir, { recursive: true })
  const row = (id, at, usage) => ({ timestamp: at, message: { id, usage } })
  await writeFile(path.join(dir, 's.jsonl'), jsonl([
    row('m1', '2026-12-01T18:00:00', { input_tokens: 10, output_tokens: 20, cache_creation_input_tokens: 70, cache_read_input_tokens: 1000 }),
    row('m1', '2026-12-01T18:00:01', { input_tokens: 10, output_tokens: 20, cache_creation_input_tokens: 70, cache_read_input_tokens: 1000 }),
    row('m2', '2026-11-20T10:00:00', { input_tokens: 1, output_tokens: 2 }),
  ]))
  await writeFile(path.join(home, '.claude.json'), JSON.stringify({ oauthAccount: { organizationType: 'claude_max', organizationRateLimitTier: 'default_claude_max_5x', emailAddress: 'secret@example.com' } }))
  const usage = await readCliUsage({ engine: 'claude', accountId: 'default' }, { now: NOW, env: { CLAUDE_CONFIG_DIR: home } })
  assert.equal(usage.loggedIn, false)
  assert.deepEqual(usage.plan, { id: 'max', tier: '5x' })
  assert.equal(JSON.stringify(usage).includes('secret@example.com'), false)
  assert.equal(usage.today, 100)
  assert.equal(usage.last30d, 103)
  assert.equal(usage.last5h, 100)
  assert.equal(usage.days.at(-1).cacheRead, 1000)
})

test('named accounts resolve under ~/.wharnex and forged ids or engines are refused', () => {
  assert.equal(cliHome('claude', ID, { home: '/h' }), `/h/.wharnex/claude/${ID}`)
  assert.throws(() => cliHome('claude', '../../etc'), /inválida/)
  assert.throws(() => cliHome('bash', 'default'), /desconhecido/)
})

test('a missing home reports no usage instead of failing', async () => {
  const usage = await readCliUsage({ engine: 'codex', accountId: ID }, { now: NOW, home: await tmp(), codexPlan: { binary: '' } })
  assert.deepEqual([usage.loggedIn, usage.today, usage.days], [false, 0, []])
})

test('the IPC channel only answers trusted senders and passes engine and account id', async () => {
  const handlers = new Map()
  let trusted = 0
  registerCliUsageIPC({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, trustedSender: () => { trusted += 1 } })
  await assert.rejects(handlers.get('wharness:cli-usage:read')({}, { engine: 'rm', accountId: 'default' }), /desconhecido/)
  assert.equal(trusted, 1)
})

test('native history transfer checks sender trust before touching account state', async () => {
  const handlers = new Map()
  registerCliUsageIPC({ ipcMain: { handle: (name, fn) => handlers.set(name, fn) }, trustedSender: () => { throw new Error('untrusted sender') } })
  await assert.rejects(handlers.get('wharnex:cli-usage:transfer-codex-session')({}, {}), /untrusted sender/)
})

test('existing named accounts are listed by id only, ignoring anything else in the folder', async () => {
  const home = await tmp()
  await mkdir(path.join(home, '.wharnex', 'claude', ID), { recursive: true })
  await mkdir(path.join(home, '.wharnex', 'claude', 'not-an-account'), { recursive: true })
  await writeFile(path.join(home, '.wharnex', 'claude', 'account-00000000-0000-0000-0000-000000000000'), 'a file, not a directory')
  assert.deepEqual(await listCliAccounts('claude', { home }), [ID])
  assert.deepEqual(await listCliAccounts('codex', { home }), [])
  await assert.rejects(listCliAccounts('bash', { home }), /desconhecido/)
})

test('the default Claude account reads its plan from ~/.claude.json next to the .claude folder', async () => {
  const home = await tmp()
  await mkdir(path.join(home, '.claude'), { recursive: true })
  await writeFile(path.join(home, '.claude.json'), JSON.stringify({ oauthAccount: { organizationType: 'claude_pro', organizationRateLimitTier: 'default_claude_ai' } }))
  const usage = await readCliUsage({ engine: 'claude', accountId: 'default' }, { now: NOW, home, env: {} })
  assert.deepEqual(usage.plan, { id: 'pro' })
})

test('the plan answered by the CLI wins over session records and covers accounts that never ran a session', async () => {
  const { EventEmitter } = await import('node:events')
  const { PassThrough } = await import('node:stream')
  const { forgetCodexPlans } = await import('./codex-plan.mjs')
  forgetCodexPlans()
  const spawnProcess = () => {
    const child = new EventEmitter(); child.stdout = new PassThrough(); child.kill = () => {}
    child.stdin = { write: (text) => {
      const message = JSON.parse(text)
      if (message.method === 'initialize') child.stdout.write(`${JSON.stringify({ id: message.id, result: {} })}\n`)
      if (message.method === 'account/read') child.stdout.write(`${JSON.stringify({ id: message.id, result: { account: { planType: 'pro', email: 'x@y.z' } } })}\n`)
      if (message.method === 'account/rateLimits/read') child.stdout.write(`${JSON.stringify({ id: message.id, error: { code: -32601, message: 'Unavailable' } })}\n`)
    } }
    return child
  }
  const home = await tmp()
  await writeFile(path.join(home, 'auth.json'), '{}')
  const usage = await readCliUsage({ engine: 'codex', accountId: 'default' }, { now: NOW, env: { CODEX_HOME: home }, codexPlan: { spawnProcess, binary: '/bin/codex' } })
  assert.deepEqual(usage.plan, { id: 'pro' })
  assert.equal(usage.days.length, 0)
  assert.equal(JSON.stringify(usage).includes('x@y.z'), false)
})

test('idle Claude quotas remain visible as dated records rather than fresh allowances', async () => {
  const home = await tmp()
  await writeFile(path.join(home, '.credentials.json'), '{}')
  await writeFile(path.join(home, 'wharnex-quota.json'), JSON.stringify({
    observedAt: NOW - 3600000, windows: { seven_day: { used_percentage: 44, resets_at: NOW / 1000 + 86400 } },
  }))
  const usage = await readCliUsage({ engine: 'claude', accountId: 'default' }, { now: NOW, env: { CLAUDE_CONFIG_DIR: home } })
  assert.equal(usage.limits.secondary.usedPercent, 44)
  assert.equal(usage.limitsSource, 'recorded')
  assert.equal(usage.limitsObservedAt, NOW - 3600000)
})
