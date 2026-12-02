import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import os from 'node:os'
import path from 'node:path'

export const ID = '123e4567-e89b-12d3-a456-426614174000'
export const OTHER = '123e4567-e89b-12d3-a456-426614174001'
export const ROLLOUT = '123e4567-e89b-12d3-a456-426614174003'
export const ACCOUNT = 'account-123e4567-e89b-12d3-a456-426614174002'
export const schema = `CREATE TABLE threads(id TEXT PRIMARY KEY, rollout_path TEXT NOT NULL, cwd TEXT NOT NULL, updated_at INTEGER, archived INTEGER DEFAULT 0, history_mode TEXT, title TEXT);
CREATE TABLE _sqlx_migrations(version INTEGER PRIMARY KEY, checksum BLOB);
CREATE TABLE thread_dynamic_tools(thread_id TEXT REFERENCES threads(id),position INTEGER,name TEXT, PRIMARY KEY(thread_id,position));
CREATE TABLE logs(thread_id TEXT,body TEXT);
CREATE INDEX thread_cwd ON threads(cwd);`

export async function fixture() {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-codex-transfer-'))
  const source = path.join(home, '.codex')
  const target = path.join(home, '.wharnex/codex', ACCOUNT)
  const project = path.join(home, 'project')
  await mkdir(project)
  await mkdir(source)
  await mkdir(target, { recursive: true })
  await writeFile(path.join(source, 'auth.json'), 'source credentials')
  await writeFile(path.join(target, 'auth.json'), 'target credentials')
  return { home, source, target, project, env: {} }
}

export async function rollout(root, project, { id = ID, rolloutID = id, base, mode = 'paginated', body = 'conversation' } = {}) {
  const file = path.join(root, 'sessions/2026/12', `rollout-2026-12-02T00-00-00-${rolloutID}.jsonl`)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, `${JSON.stringify({ type: 'session_meta', payload: { id, cwd: project, history_mode: mode, ...(base ? { history_base: { thread_id: base, end_ordinal_exclusive: 10 } } : {}) } })}\n${body}\n`)
  return file
}

export function database(root) {
  const db = new DatabaseSync(path.join(root, 'state_5.sqlite'))
  db.exec(schema)
  db.prepare('INSERT INTO _sqlx_migrations VALUES(?,?)').run(1, new Uint8Array([1, 2]))
  return db
}

export function thread(db, id, file, project, updated = 10) {
  db.prepare('INSERT INTO threads VALUES(?,?,?,?,?,?,?)').run(id, file, project, updated, 0, 'paginated', `Chat ${id}`)
  db.prepare('INSERT INTO thread_dynamic_tools VALUES(?,?,?)').run(id, 0, 'example')
}
