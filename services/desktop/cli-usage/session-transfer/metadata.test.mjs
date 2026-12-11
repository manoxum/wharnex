import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdir, mkdtemp, writeFile, appendFile, rm, symlink } from 'node:fs/promises'
import { Worker } from 'node:worker_threads'
import { once } from 'node:events'
import os from 'node:os'
import path from 'node:path'
import { readSessionMetadata } from './index.mjs'
import { createSessionMetadataReader } from './worker-client.mjs'
import { fixture, rollout, database, thread, ID, OTHER } from './fixtures.mjs'

test('reads only the exact native Codex name and resolves its bounded terminal title hint', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const main = await rollout(f.source, f.project)
  const db = database(f.source)
  thread(db, ID, main, f.project)
  thread(db, OTHER, main, f.project)
  db.exec('ALTER TABLE threads ADD COLUMN name TEXT')
  db.prepare('UPDATE threads SET name=? WHERE id=?').run('Título definido pelo Codex', ID)
  db.close()
  const query = { engine: 'codex', accountId: 'default', projectPath: f.project }
  assert.equal(await readSessionMetadata(query, f), undefined, 'two native sessions cannot be guessed by last activity')
  const found = await readSessionMetadata({ ...query, sessionId: ID }, f)
  assert.deepEqual(found, { session_id: ID, title: 'Título definido pelo Codex' })
  assert.equal(await readSessionMetadata({ ...query, sessionHint: ID.slice(0, 29) }, f), undefined, 'ambiguous hints fail closed')
  assert.deepEqual(await readSessionMetadata({ ...query, sessionHint: ID }, f), found)
})

test('supports the legacy Codex name index without using prompt text as a title', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const main = await rollout(f.source, f.project)
  const db = database(f.source); thread(db, ID, main, f.project); db.close()
  await writeFile(path.join(f.source, 'session_index.jsonl'), `${JSON.stringify({ id: OTHER, thread_name: 'unrelated' })}\n${JSON.stringify({ id: ID, thread_name: 'Native name' })}\n`)
  assert.deepEqual(await readSessionMetadata({ engine: 'codex', accountId: 'default', projectPath: f.project, sessionId: ID }, f), { session_id: ID, title: 'Native name' })
})

test('Claude custom titles take precedence over AI titles and message bodies are ignored', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const directory = path.join(f.home, '.claude/projects', f.project.replace(/[^A-Za-z0-9]/g, '-'))
  await mkdir(directory, { recursive: true })
  const file = path.join(directory, `${ID}.jsonl`)
  const records = [{ type: 'summary', summary: 'Old summary' }, { type: 'ai-title', aiTitle: 'Automatic title' },
    { type: 'custom-title', customTitle: 'Human title', sessionId: ID },
    { type: 'assistant', customTitle: 'secret message data', message: { content: 'private' } },
    { type: 'custom-title', customTitle: 'Other chat', sessionId: OTHER }]
  await writeFile(file, records.map((record) => JSON.stringify(record)).join('\n'))
  const query = { engine: 'claude', accountId: 'default', sessionId: ID, projectPath: f.project }
  assert.deepEqual(await readSessionMetadata(query, f), { session_id: ID, title: 'Human title' })
  await rm(file)
  await symlink(path.join(f.source, 'auth.json'), file)
  await assert.rejects(readSessionMetadata(query, f), /Symlink/)
})

test('rejects invalid accounts, ids and metadata hints before reading profile data', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const base = { engine: 'codex', accountId: 'default', projectPath: f.project, sessionId: ID }
  for (const change of [{ accountId: '../private' }, { sessionId: '../../auth.json' }, { sessionHint: '%' }, { projectPath: '../private' }]) {
    await assert.rejects(readSessionMetadata({ ...base, ...change }, f))
  }
})

test('finds the exact Codex generated name in the middle of a large native index', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const main = await rollout(f.source, f.project)
  const db = database(f.source); thread(db, ID, main, f.project); db.close()
  const unrelated = JSON.stringify({ id: OTHER, thread_name: 'x'.repeat(1000) }) + '\n'
  await writeFile(path.join(f.source, 'session_index.jsonl'), unrelated.repeat(300) + JSON.stringify({ id: ID, thread_name: 'Generated conversation name' }) + '\n' + unrelated.repeat(300))
  const query = { engine: 'codex', accountId: 'default', projectPath: f.project, sessionId: ID }
  assert.deepEqual(await readSessionMetadata(query, f), { session_id: ID, title: 'Generated conversation name' })
  const index = path.join(f.source, 'session_index.jsonl')
  await appendFile(index, JSON.stringify({ id: ID, thread_name: 'Renamed conversation' }) + '\n' + '{incomplete')
  assert.equal((await readSessionMetadata(query, f)).title, 'Renamed conversation')
  await rm(index); await symlink(path.join(f.source, 'auth.json'), index)
  await assert.rejects(readSessionMetadata(query, f), /Symlink/)
})

test('a reserved Claude UUID is not native conversation evidence before the first prompt', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  await mkdir(path.join(f.home, '.claude'), { recursive: true })
  const query = { engine: 'claude', accountId: 'default', projectPath: f.project, sessionId: ID }
  assert.equal(await readSessionMetadata(query, f), undefined)
  const directory = path.join(f.home, '.claude/projects', f.project.replace(/[^A-Za-z0-9]/g, '-'))
  await mkdir(directory, { recursive: true })
  const file = path.join(directory, `${ID}.jsonl`)
  await writeFile(file, '')
  assert.equal(await readSessionMetadata(query, f), undefined)
  await writeFile(file, JSON.stringify({ type: 'user', sessionId: ID, message: { content: 'First prompt' } }) + '\n')
  assert.deepEqual(await readSessionMetadata(query, f), { session_id: ID, title: '' })
})

async function claudeHistory(t) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-metadata-reader-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const project = path.join(home, 'project')
  const history = path.join(home, '.claude', 'projects', project.replace(/[^A-Za-z0-9]/g, '-'))
  await mkdir(project); await mkdir(history, { recursive: true })
  const file = path.join(history, `${ID}.jsonl`)
  await writeFile(file, `${JSON.stringify({ type: 'ai-title', aiTitle: 'Primeiro título', sessionId: ID })}\n`)
  return { home, file, request: { engine: 'claude', accountId: 'default', projectPath: project, sessionId: ID } }
}

test('consecutive metadata polls share one resident worker and follow an appended title', async (t) => {
  const { home, file, request } = await claudeHistory(t)
  const reader = createSessionMetadataReader({ idleMs: 50 })
  t.after(() => reader.close())
  const read = (changes) => readSessionMetadata({ ...request, ...changes }, { home, env: {}, reader })
  assert.deepEqual(await read(), { session_id: ID, title: 'Primeiro título' })
  await appendFile(file, `${JSON.stringify({ type: 'custom-title', customTitle: 'Renomeada', sessionId: ID })}\n`)
  assert.deepEqual(await Promise.all([read(), read()]), [{ session_id: ID, title: 'Renomeada' }, { session_id: ID, title: 'Renomeada' }])
  assert.equal(await read({ sessionId: OTHER }), undefined)
  await assert.rejects(read({ projectPath: 'relative' }), /Metadados de sessão CLI inválidos/)
  assert.equal(reader.stats().spawned, 1)
})

test('a Desktop still using the one-shot protocol is answered by the same worker file', async (t) => {
  const { home, request } = await claudeHistory(t)
  const worker = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { operation: 'metadata', request, home, env: {} } })
  const [reply] = await once(worker, 'message')
  assert.deepEqual(reply, { ok: true, value: { session_id: ID, title: 'Primeiro título' } })
})
