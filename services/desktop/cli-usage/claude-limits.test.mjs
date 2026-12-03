import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { readClaudeLimits } from './claude-limits.mjs'

test('reads numeric Claude windows and rejects stale quota', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-quota-'))
  try {
    const now = Date.now()
    await writeFile(path.join(home, 'wharnex-quota.json'), JSON.stringify({ observedAt: now, windows: { seven_day: { used_percentage: 96, resets_at: now / 1000 + 5000 } } }))
    assert.equal((await readClaudeLimits(home, now)).secondary.usedPercent, 96)
    assert.equal(await readClaudeLimits(home, now + 300001), undefined)
  } finally { await rm(home, { recursive: true }) }
})
