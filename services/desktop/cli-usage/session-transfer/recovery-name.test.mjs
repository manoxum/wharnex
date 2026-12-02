import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { writeFile, rm } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fixture, database, rollout, thread, ID, OTHER } from './fixtures.mjs'
import { readSessionMetadata } from './metadata.mjs'

test('repairs a nonexistent legacy UUID only through a unique native name in the same profile/project', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const main = await rollout(f.source, f.project)
  const db = database(f.source); thread(db, ID, main, f.project); db.close()
  const index = path.join(f.source, 'session_index.jsonl')
  await writeFile(index, JSON.stringify({ id: ID, thread_name: 'Trabalho' }) + '\n')
  const query = { engine: 'codex', accountId: 'default', sessionId: OTHER, sessionName: 'Trabalho', projectPath: f.project }
  assert.equal((await readSessionMetadata(query, f))?.session_id, ID)
  assert.equal(await readSessionMetadata({ ...query, sessionName: 'Novo chat' }, f), undefined)
  assert.equal(await readSessionMetadata({ ...query, sessionName: 'Other' }, f), undefined)
  const ambiguous = new DatabaseSync(path.join(f.source, 'state_5.sqlite'))
  thread(ambiguous, '123e4567-e89b-12d3-a456-426614174002', main, f.project); ambiguous.close()
  await writeFile(index, [ID, '123e4567-e89b-12d3-a456-426614174002'].map((id) => JSON.stringify({ id, thread_name: 'Trabalho' })).join('\n'))
  assert.equal(await readSessionMetadata(query, f), undefined)
})
