import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { readClaudeLimits } from './claude-limits.mjs'

test('reads numeric Claude windows and rejects expired windows', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-quota-'))
  try {
    const now = Date.now()
    await writeFile(path.join(home, 'wharnex-quota.json'), JSON.stringify({ observedAt: now, windows: { seven_day: { used_percentage: 96, resets_at: now / 1000 + 5000 } } }))
    assert.equal((await readClaudeLimits(home, now)).secondary.usedPercent, 96)
    assert.equal(await readClaudeLimits(home, now + 5000001), undefined)
  } finally { await rm(home, { recursive: true }) }
})

test('retains the dated quota until reset so idle accounts still show their indicators', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-idle-quota-'))
  try {
    const now = Date.now()
    await writeFile(path.join(home, 'wharnex-quota.json'), JSON.stringify({ observedAt: now - 3600000,
      windows: { seven_day: { used_percentage: 44, resets_at: now / 1000 + 5000 } } }))
    assert.equal((await readClaudeLimits(home, now))?.secondary?.usedPercent, 44)
  } finally { await rm(home, { recursive: true }) }
})

test('takes each window from the session whose numbers moved last, not from a summary that lost one', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-session-quota-'))
  try {
    const now = Date.now(), reset = now / 1000 + 5000
    const week = (used_percentage) => ({ used_percentage, resets_at: reset })
    await writeFile(path.join(home, 'wharnex-quota.json'), JSON.stringify({ observedAt: now, windows: { seven_day: week(62) }, sessions: {
      idle: { changedAt: now - 60000, windows: { seven_day: week(62) } },
      active: { changedAt: now - 1000, windows: { five_hour: { used_percentage: 11, resets_at: reset }, seven_day: week(74) } },
      lapsed: { changedAt: now, windows: { five_hour: { used_percentage: 100, resets_at: now / 1000 - 60 } } },
    } }))
    const limits = await readClaudeLimits(home, now)
    assert.equal(limits.primary.usedPercent, 11)
    assert.equal(limits.secondary.usedPercent, 74)
  } finally { await rm(home, { recursive: true }) }
})

test('holds a window steady against lower readings until they persist or a new window starts', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-steady-quota-'))
  try {
    const start = Date.now(), reset = start / 1000 + 50000
    const read = async (used_percentage, at, resets_at = reset) => {
      await writeFile(path.join(home, 'wharnex-quota.json'), JSON.stringify({ observedAt: at, windows: { seven_day: { used_percentage, resets_at } } }))
      return (await readClaudeLimits(home, at)).secondary.usedPercent
    }
    assert.equal(await read(74, start), 74)
    assert.equal(await read(53, start + 5000), 74)
    assert.equal(await read(75, start + 10000), 75)
    assert.equal(await read(60, start + 15000), 75)
    assert.equal(await read(60, start + 15000 + 180000), 60) // a plan change eventually shows
    assert.equal(await read(3, start + 400000, reset + 604800), 3) // a new window starts from its own number
  } finally { await rm(home, { recursive: true }) }
})
