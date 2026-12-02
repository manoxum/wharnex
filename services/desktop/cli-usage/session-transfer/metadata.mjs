import { activeCodexRollouts } from './active-session.mjs'
import { readClaudeTitle } from './claude-title.mjs'
import { open, realpath } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import os from 'node:os'
import { cliHome } from '../homes.mjs'
import { UUID, noLinks, stateFile } from './paths.mjs'

const hintPattern = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{5}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const title = (value) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 200) : ''

/** Read only bounded metadata records, never assistant/user message bodies. */
async function metadataLines(file) {
  try { await noLinks(file) } catch (error) { if (error.code === 'ENOENT') return []; throw error }
  const handle = await open(file, 'r')
  try {
    const size = (await handle.stat()).size
    const chunks = []
    for (const start of [...new Set([0, Math.max(0, size - 256 * 1024)])]) {
      const buffer = Buffer.alloc(Math.min(256 * 1024, size - start))
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, start)
      chunks.push(buffer.subarray(0, bytesRead).toString('utf8'))
    }
    return chunks.flatMap((chunk) => chunk.split('\n').flatMap((line) => {
      try { const record = JSON.parse(line); return record && typeof record === 'object' ? [record] : [] }
      catch { return [] }
    }))
  } finally { await handle.close() }
}

export async function readSessionMetadata({ engine, accountId, sessionId, sessionHint, projectPath, discoverActive }, { home = os.homedir(), env = process.env, procRoot = '/proc' } = {}) {
  if (!path.isAbsolute(projectPath || '') || projectPath.length > 4096 || (sessionId && !UUID.test(sessionId)) || (sessionHint && !hintPattern.test(sessionHint)) || (discoverActive !== undefined && typeof discoverActive !== 'boolean')) {
    throw new Error('Metadados de sessão CLI inválidos.')
  }
  const profile = cliHome(engine, accountId, { home, env })
  await noLinks(profile)
  const project = await realpath(projectPath)
  if (engine === 'claude') {
    if (!sessionId) return
    const file = path.join(profile, 'projects', project.replace(/[^A-Za-z0-9]/g, '-'), `${sessionId}.jsonl`)
    return { session_id: sessionId, title: await readClaudeTitle(file, sessionId) }
  }
  const state = accountId === 'default' && env.CODEX_SQLITE_HOME ? env.CODEX_SQLITE_HOME : profile
  const database = await stateFile(state)
  if (!database) return
  const active = discoverActive && !sessionId && !sessionHint ? await activeCodexRollouts(profile, project, procRoot) : undefined
  if (active && !active.length) return
  const db = new DatabaseSync(database, { readOnly: true, timeout: 1500 })
  let selected
  try {
    const fields = db.prepare('PRAGMA table_info(threads)').all().map((item) => item.name)
    const name = fields.includes('name') ? 'name' : "NULL AS name"
    if (active && !fields.includes('source')) return
    const selector = sessionId ? 'AND id=?' : sessionHint ? 'AND id LIKE ?' : active ? `AND id IN (${active.map(() => '?')}) AND source='cli'` : ''
    const params = [project, ...(sessionId ? [sessionId] : sessionHint ? [`${sessionHint}%`] : active || [])]
    const rows = db.prepare(`SELECT id,${name} FROM threads WHERE cwd=? AND archived=0 ${selector} LIMIT 2`).all(...params)
    if (rows.length !== 1 || !UUID.test(rows[0].id)) return
    selected = rows[0]
  } finally { db.close() }
  const records = title(selected.name) ? [] : await metadataLines(path.join(profile, 'session_index.jsonl'))
  const indexed = records.reverse().find((record) => record.id === selected.id && typeof record.thread_name === 'string')
  return { session_id: selected.id, title: title(selected.name || indexed?.thread_name) }
}
