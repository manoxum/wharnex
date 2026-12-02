import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile, rm, appendFile } from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { transferCodexSession } from './index.mjs'
import { ACCOUNT, ID, OTHER, ROLLOUT, fixture, rollout, database, thread } from './fixtures.mjs'

test('moves one paginated Codex conversation, its immutable history and SQLite state without credentials or unrelated chats', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const original = await rollout(f.source, f.project, { rolloutID: ROLLOUT, body: 'original context' })
  const main = await rollout(f.source, f.project, { base: ROLLOUT })
  const other = await rollout(f.source, f.project, { id: OTHER })
  const sourceDB = database(f.source)
  thread(sourceDB, ID, main, f.project, 20)
  thread(sourceDB, OTHER, other, f.project, 10)
  sourceDB.prepare('INSERT INTO logs VALUES(?,?)').run(ID, 'private operational log')
  sourceDB.close()
  const result = await transferCodexSession({ from: 'default', to: ACCOUNT, projectPath: f.project }, f)
  assert.equal(result.session_id, ID)
  const targetDB = new DatabaseSync(path.join(f.target, 'state_5.sqlite'))
  const row = targetDB.prepare('SELECT * FROM threads WHERE id=?').get(ID)
  assert.equal(row.rollout_path, path.join(f.target, path.relative(f.source, main)))
  assert.equal(row.history_mode, 'paginated')
  assert.equal(targetDB.prepare('SELECT count(*) AS n FROM threads').get().n, 1)
  assert.equal(targetDB.prepare('SELECT count(*) AS n FROM thread_dynamic_tools').get().n, 1)
  assert.equal(targetDB.prepare('SELECT count(*) AS n FROM logs').get().n, 0)
  targetDB.close()
  assert.equal(await readFile(path.join(f.target, 'auth.json'), 'utf8'), 'target credentials')
  const ancestor = path.join(f.target, path.relative(f.source, original))
  assert.match(await readFile(ancestor, 'utf8'), /original context/)
  // A continued conversation returns to the original account with the same native id.
  await appendFile(row.rollout_path, 'continued\n')
  await transferCodexSession({ from: ACCOUNT, to: 'default', sessionId: ID, projectPath: f.project }, f)
  assert.match(await readFile(main, 'utf8'), /continued/)
  assert.equal(await readFile(path.join(f.source, 'auth.json'), 'utf8'), 'source credentials')
})

test('keeps the destination account’s other conversations intact', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const main = await rollout(f.source, f.project)
  const sourceDB = database(f.source); thread(sourceDB, ID, main, f.project); sourceDB.close()
  const other = await rollout(f.target, f.project, { id: OTHER })
  const targetDB = database(f.target); thread(targetDB, OTHER, other, f.project); targetDB.close()
  await transferCodexSession({ from: 'default', to: ACCOUNT, sessionId: ID, projectPath: f.project }, f)
  const db = new DatabaseSync(path.join(f.target, 'state_5.sqlite'))
  assert.equal(db.prepare('SELECT count(*) AS n FROM threads').get().n, 2)
  assert.equal(db.prepare('SELECT rollout_path FROM threads WHERE id=?').get(OTHER).rollout_path, other)
  db.close()
})

test('also resumes a legacy rollout without a SQLite index', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const main = await rollout(f.source, f.project, { mode: 'legacy' })
  assert.equal((await transferCodexSession({ from: 'default', to: ACCOUNT, projectPath: f.project }, f)).session_id, ID)
  assert.equal(await readFile(path.join(f.target, path.relative(f.source, main)), 'utf8'), await readFile(main, 'utf8'))
})
