import assert from 'node:assert/strict'
import test from 'node:test'
import { writeFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { fixture, database, rollout, thread, ID, OTHER } from '../session-transfer/fixtures.mjs'
import { listNativeSessions } from './index.mjs'
test('recovery inventory contains only native identity/name for this account and project', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const file = await rollout(f.source, f.project)
  const db = database(f.source); thread(db, ID, file, f.project); thread(db, OTHER, file, '/other-project'); db.close()
  await writeFile(path.join(f.source, 'session_index.jsonl'), JSON.stringify({ id: ID, thread_name: 'Trabalho' }) + '\n')
  assert.deepEqual(await listNativeSessions({ engine: 'codex', accountId: 'default', projectPath: f.project }, f), [{ session_id: ID, title: 'Trabalho' }])
  await assert.rejects(listNativeSessions({ engine: 'codex', accountId: '../private', projectPath: f.project }, f))
})
