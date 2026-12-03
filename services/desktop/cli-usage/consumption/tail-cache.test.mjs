import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, symlink, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createTailMetadataReader } from './tail-cache.mjs'

test('reuses unchanged metadata and invalidates replacement, with bounded cache entries', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wharnex-tail-'))
  try {
    let parses = 0
    const reader = createTailMetadataReader((text) => { parses++; return { length: text.length } }, { maxEntries: 2 })
    const file = path.join(root, 'history')
    await writeFile(file, 'one')
    assert.deepEqual(await reader(file), { length: 3 })
    assert.deepEqual(await reader(file), { length: 3 })
    assert.equal(parses, 1)
    await writeFile(file, 'updated')
    assert.deepEqual(await reader(file), { length: 7 })
    assert.equal(parses, 2)
    for (const name of ['second', 'third']) {
      await writeFile(path.join(root, name), name)
      await reader(path.join(root, name))
    }
    await reader(file)
    assert.equal(parses, 5)
    await symlink(file, path.join(root, 'link'))
    await assert.rejects(reader(path.join(root, 'link')), /Symlink/)
  } finally { await rm(root, { recursive: true }) }
})

test('tail projections cannot retain transcript fields in Codex metadata', async () => {
  const { lastTokenCount } = await import('./codex.mjs')
  const result = lastTokenCount(JSON.stringify({ timestamp: '2026-12-03', payload: {
    type: 'token_count', info: { total_token_usage: { total_tokens: 1 } },
    rate_limits: { secret: 'discard-this', primary: { used_percent: 10, other: 'discard-this' } },
  } }))
  assert.equal(JSON.stringify(result).includes('discard-this'), false)
})
