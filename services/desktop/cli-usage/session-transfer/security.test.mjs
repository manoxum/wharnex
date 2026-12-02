import assert from 'node:assert/strict'
import test from 'node:test'
import { writeFile, symlink, rm, readFile } from 'node:fs/promises'
import path from 'node:path'
import { transferCodexSession } from './index.mjs'
import { ACCOUNT, ID, ROLLOUT, fixture, rollout, database, thread } from './fixtures.mjs'

for (const attack of ['outside-path', 'source-link', 'target-link', 'target-wal-link', 'missing-ancestor', 'schema-mismatch']) {
  test(`rejects ${attack} without copying credentials or replacing destination history`, async (t) => {
    const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
    const main = await rollout(f.source, f.project, attack === 'missing-ancestor' ? { base: ROLLOUT } : {})
    const db = database(f.source)
    thread(db, ID, attack === 'outside-path' ? path.join(f.home, 'private.jsonl') : main, f.project)
    db.close()
    if (attack === 'source-link') {
      await rm(main)
      await symlink(path.join(f.source, 'auth.json'), main)
    }
    if (attack === 'target-link') await symlink(path.join(f.target, 'auth.json'), path.join(f.target, 'state_5.sqlite'))
    if (attack === 'target-wal-link') await symlink(path.join(f.target, 'auth.json'), path.join(f.target, 'state_5.sqlite-wal'))
    if (attack === 'schema-mismatch') {
      const targetDB = database(f.target)
      targetDB.prepare('UPDATE _sqlx_migrations SET checksum=?').run(new Uint8Array([9]))
      targetDB.close()
    }
    await assert.rejects(transferCodexSession({ from: 'default', to: ACCOUNT, sessionId: ID, projectPath: f.project }, f))
    assert.equal(await readFile(path.join(f.source, 'auth.json'), 'utf8'), 'source credentials')
    assert.equal(await readFile(path.join(f.target, 'auth.json'), 'utf8'), 'target credentials')
  })
}

test('fails closed if a paginated conversation has lost its SQLite metadata', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  await rollout(f.source, f.project)
  await assert.rejects(transferCodexSession({ from: 'default', to: ACCOUNT, projectPath: f.project }, f), /SQLite/)
})

test('does not expose malformed native history text through its error', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const file = await rollout(f.source, f.project, { mode: 'legacy' })
  await writeFile(file, 'private credential-like text is not JSON')
  await assert.rejects(transferCodexSession({ from: 'default', to: ACCOUNT, projectPath: f.project }, f), (error) => !error.message.includes('private credential-like'))
})
