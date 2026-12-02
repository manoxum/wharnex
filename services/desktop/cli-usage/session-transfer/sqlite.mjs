import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { historyRelative, MAX_BYTES, noLinks, prepareDirectory, UUID } from './paths.mjs'

const THREAD_TABLES = new Set(['thread_dynamic_tools', 'thread_goals', 'thread_read_state', 'thread_attachments', 'thread_artifacts', 'stage1_outputs', 'rollout_migration_state'])

const quoted = (name) => `"${name.replaceAll('"', '""')}"`
const columns = (db, table) => db.prepare(`PRAGMA table_info(${quoted(table)})`).all().map((item) => item.name)
const rows = (db, table, ids) => db.prepare(`SELECT * FROM ${quoted(table)} WHERE thread_id IN (${ids.map(() => '?').join(',')})`).all(...ids)

export function snapshot(file, wanted, project) {
  const db = new DatabaseSync(file, { readOnly: true, timeout: 5000 })
  try {
    db.exec('BEGIN')
    const fields = columns(db, 'threads')
    const updated = fields.includes('updated_at_ms') ? 'updated_at_ms' : 'updated_at'
    const thread = wanted
      ? db.prepare('SELECT * FROM threads WHERE id=? AND cwd=?').get(wanted, project)
      : db.prepare(`SELECT * FROM threads WHERE cwd=? AND archived=0 ORDER BY ${quoted(updated)} DESC LIMIT 1`).get(project)
    if (!thread) return
    if (!UUID.test(thread.id)) throw new Error('Identificador no índice Codex inválido.')
    return { thread, file }
  } finally { db.close() }
}

export function capture(file, ids) {
  const db = new DatabaseSync(file, { readOnly: true, timeout: 5000 })
  try {
    db.exec('BEGIN')
    const schema = db.prepare("SELECT name,type,sql FROM sqlite_schema WHERE type IN ('table','index') AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type DESC").all()
    const records = new Map()
    let total = 0
    for (const item of schema.filter((entry) => entry.type === 'table')) {
      let selected = []
      if (item.name === '_sqlx_migrations') selected = db.prepare('SELECT * FROM _sqlx_migrations').all()
      else if (item.name === 'threads') selected = db.prepare(`SELECT * FROM threads WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids)
      else if (THREAD_TABLES.has(item.name) && columns(db, item.name).includes('thread_id')) selected = rows(db, item.name, ids)
      for (const row of selected) total += Buffer.byteLength(JSON.stringify(row))
      if (total > MAX_BYTES) throw new Error('Metadados Codex superiores a 64 MiB.')
      if (selected.length) records.set(item.name, selected)
    }
    return { schema, records }
  } finally { db.close() }
}

export async function merge(snapshot, destination, sourceHome, targetHome) {
  await noLinks(destination, true)
  for (const suffix of ['-wal', '-shm', '-journal']) await noLinks(destination + suffix, true)
  await prepareDirectory(path.dirname(destination))
  const db = new DatabaseSync(destination, { timeout: 5000 })
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE')
    const fresh = !db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' LIMIT 1").get()
    if (fresh) {
      for (const item of snapshot.schema) {
        if (!db.prepare('SELECT 1 FROM sqlite_schema WHERE name=?').get(item.name)) {
          if (!/^CREATE (?:UNIQUE )?(?:TABLE|INDEX)\b/i.test(item.sql)) throw new Error('Schema Codex não suportado.')
          db.prepare(item.sql).run()
        }
      }
    } else {
      for (const [table, records] of snapshot.records) {
        const available = columns(db, table)
        if (Object.keys(records[0]).some((key) => !available.includes(key))) throw new Error('Atualize a CLI na conta de destino antes de transferir a conversa.')
      }
      if (snapshot.records.has('_sqlx_migrations')) {
        const versions = db.prepare('SELECT version,checksum FROM _sqlx_migrations ORDER BY version').all()
        const wanted = snapshot.records.get('_sqlx_migrations').map(({ version, checksum }) => ({ version, checksum })).sort((a, b) => a.version - b.version)
        if (JSON.stringify(versions) !== JSON.stringify(wanted)) throw new Error('As contas Codex têm versões de histórico diferentes; abra a CLI de destino para atualizar.')
      }
    }
    const ordered = [...snapshot.records].sort(([a], [b]) => a === 'threads' ? -1 : b === 'threads' ? 1 : 0)
    for (const [table, records] of ordered) {
      if (!fresh && table === '_sqlx_migrations') continue
      const fields = Object.keys(records[0])
      if (table !== 'threads' && table !== '_sqlx_migrations') {
        for (const id of new Set(records.map((row) => row.thread_id))) db.prepare(`DELETE FROM ${quoted(table)} WHERE thread_id=?`).run(id)
      }
      for (const original of records) {
        const row = { ...original }
        if (table === 'threads') row.rollout_path = path.join(targetHome, historyRelative(sourceHome, row.rollout_path))
        const suffix = table === 'threads' ? ` ON CONFLICT(id) DO UPDATE SET ${fields.filter((key) => key !== 'id').map((key) => `${quoted(key)}=excluded.${quoted(key)}`).join(',')}` : ''
        db.prepare(`INSERT INTO ${quoted(table)} (${fields.map(quoted)}) VALUES (${fields.map(() => '?')})${suffix}`).run(...fields.map((key) => row[key]))
      }
    }
    db.exec('COMMIT')
  } catch (error) {
    try { db.exec('ROLLBACK') } catch { /* A failed open/create has no transaction. */ }
    throw error
  } finally { db.close() }
}
