import path from 'node:path'
import { readCodexTitles } from './codex-title.mjs'
import { UUID } from './paths.mjs'

/** Legacy placeholder repair uses unique native names, never prompt/title prose from threads.title. */
export async function recoverSessionName(db, profile, project, name) {
  if (!name || name === 'Novo chat') return
  const fields = db.prepare('PRAGMA table_info(threads)').all().map((item) => item.name)
  const rows = db.prepare(`SELECT id,${fields.includes('name') ? 'name' : 'NULL AS name'} FROM threads WHERE cwd=? AND archived=0 LIMIT 129`).all(project)
  if (rows.length > 128) return
  const candidates = new Map(rows.filter((row) => UUID.test(row.id)).map((row) => [row.id, row]))
  const names = await readCodexTitles(path.join(profile, 'session_index.jsonl'), new Set(candidates.keys()))
  const matches = [...candidates.values()].filter((row) => (row.name || names.get(row.id)) === name)
  return matches.length === 1 ? matches[0].id : undefined
}
