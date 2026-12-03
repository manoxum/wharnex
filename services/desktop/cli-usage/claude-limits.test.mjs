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
