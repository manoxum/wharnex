import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { readCliUsage } from './read.mjs'

const NOW = Date.parse('2026-12-02T08:00:00Z')
const RESET = NOW / 1000 + 7 * 86400
const window = (usedPercent, windowDurationMins) => ({ usedPercent, windowDurationMins, resetsAt: RESET })

function server(result) {
  const calls = []
  const spawnProcess = (_file, _args, options) => {
    const child = new EventEmitter()
    child.stdout = new PassThrough()
    child.kill = () => {}
    child.stdin = { write(text) {
      const message = JSON.parse(text)
      calls.push({ method: message.method, home: options.env.CODEX_HOME })
      const reply = message.method === 'initialize' ? {} : message.method === 'account/rateLimits/read' ? result() : undefined
      if (reply !== undefined) child.stdout.write(`${JSON.stringify({ id: message.id, result: reply })}\n`)
    } }
    return child
  }
  return { spawnProcess, binary: '/bin/codex', timeoutMs: 30, calls }
}

async function fixture(t, { sessions = true, loggedIn = true } = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-limits-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  if (loggedIn) await writeFile(path.join(home, 'auth.json'), '{}')
  if (sessions) {
    const dir = path.join(home, 'sessions', '2026', '12', '02')
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, 'rollout.jsonl'), `${JSON.stringify({
      timestamp: '2026-12-02T07:00:00Z', payload: {
        type: 'token_count', info: { total_token_usage: { total_tokens: 1500 } },
        rate_limits: { primary: { used_percent: 98, window_minutes: 300, resets_at: RESET },
          secondary: { used_percent: 97, window_minutes: 10080, resets_at: RESET } },
      },
    })}\n`)
  }
  return home
}

const read = (home, codexLimits) => readCliUsage({ engine: 'codex', accountId: 'default' }, {
  now: NOW, env: { CODEX_HOME: home }, codexPlan: { binary: '' }, codexLimits,
})

test('an early provider reset replaces stale session percentages without changing token totals', async (t) => {
  const home = await fixture(t)
  const live = server(() => ({ rateLimits: { primary: window(0, 300), secondary: window(0, 10080) }, accountId: 'private-account' }))
  const usage = await read(home, live)
  assert.deepEqual(usage.limits, {
    primary: { usedPercent: 0, windowMinutes: 300, resetsAt: RESET },
    secondary: { usedPercent: 0, windowMinutes: 10080, resetsAt: RESET },
  })
  assert.equal(usage.limitsSource, 'live')
  assert.equal(usage.limitsObservedAt, NOW)
  assert.equal(usage.today, 1500)
  assert.equal(JSON.stringify(usage).includes('private-account'), false)
  assert.ok(live.calls.some((call) => call.method === 'account/rateLimits/read' && call.home === home))
})

test('refresh reads changed provider limits even before the previous reset date', async (t) => {
  const home = await fixture(t)
  let used = 97
  const live = server(() => ({ rateLimits: { primary: window(used, 300), secondary: null } }))
  assert.equal((await read(home, live)).limits.primary.usedPercent, 97)
  used = 0
  assert.equal((await read(home, live)).limits.primary.usedPercent, 0)
})

test('live limits are available for an account with no local sessions', async (t) => {
  const home = await fixture(t, { sessions: false })
  const live = server(() => ({ rateLimits: { primary: window(4, 300), secondary: null } }))
  const usage = await read(home, live)
  assert.equal(usage.limits?.primary.usedPercent, 4)
  assert.equal(usage.limits.secondary, null)
  assert.equal(usage.today, 0)
})

test('unavailable live limits retain session fallback and a signed-out account makes no request', async (t) => {
  const home = await fixture(t)
  const silent = server(() => undefined)
  const historical = await read(home, silent)
  assert.equal(historical.limits.secondary.usedPercent, 97)
  assert.equal(historical.limitsSource, 'recorded')
  assert.equal(historical.limitsObservedAt, Date.parse('2026-12-02T07:00:00Z'))
  const signedOut = await fixture(t, { loggedIn: false })
  const live = server(() => ({ rateLimits: { primary: window(0, 300) } }))
  await read(signedOut, live)
  assert.deepEqual(live.calls, [])
})

test('the Codex bucket wins and unrelated fields never cross the usage boundary', async (t) => {
  const home = await fixture(t)
  const live = server(() => ({
    rateLimits: { primary: window(90, 300), secondary: window(90, 10080) },
    rateLimitsByLimitId: { codex: { primary: window(2, 300), secondary: null, credits: { balance: 'private' } } },
  }))
  const usage = await read(home, live)
  assert.deepEqual(usage.limits, { primary: { usedPercent: 2, windowMinutes: 300, resetsAt: RESET }, secondary: null })
  assert.equal(JSON.stringify(usage).includes('private'), false)
})

test('malformed limits fall back without treating missing data as a reset', async (t) => {
  const home = await fixture(t)
  for (const primary of [undefined, { usedPercent: '0' }, window(-1, 300), window(101, 300)]) {
    const live = server(() => ({ rateLimits: { primary, secondary: null } }))
    assert.equal((await read(home, live)).limits.primary.usedPercent, 98)
  }
})
