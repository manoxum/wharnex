import { recoverTerminalOwner } from './recovery/owner.mjs'
import { recoverSessionName } from './recovery-name.mjs'
import { activeCodexRollouts } from './active-session.mjs'
import { readClaudeTitle } from './claude-title.mjs'
import { lstat, realpath } from 'node:fs/promises'
import { readCodexTitle } from './codex-title.mjs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import os from 'node:os'
import { cliHome } from '../homes.mjs'
import { UUID, noLinks, stateFile } from './paths.mjs'

const hintPattern = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{5}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const title = (value) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 200) : ''

export async function readSessionMetadata({ engine, accountId, sessionId, sessionHint, projectPath, discoverActive, sessionName, recoverOwner }, { home = os.homedir(), env = process.env, procRoot = '/proc' } = {}) {
  if (!path.isAbsolute(projectPath || '') || projectPath.length > 4096 || (sessionName !== undefined && (typeof sessionName !== 'string' || sessionName.length > 200 || /[\p{Cc}]/u.test(sessionName))) || (sessionId && !UUID.test(sessionId)) || (sessionHint && !hintPattern.test(sessionHint)) || (discoverActive !== undefined && typeof discoverActive !== 'boolean') || (recoverOwner !== undefined && recoverOwner !== true)) {
    throw new Error('Metadados de sessão CLI inválidos.')
  }
  const profile = cliHome(engine, accountId, { home, env })
  await noLinks(profile)
  const project = await realpath(projectPath)
  if (engine === 'claude') {
    if (!sessionId) return
    const file = path.join(profile, 'projects', project.replace(/[^A-Za-z0-9]/g, '-'), `${sessionId}.jsonl`)
    try {
      await noLinks(file)
      const info = await lstat(file)
      if (!info.isFile() || !info.size) return
    } catch (error) { if (error.code === 'ENOENT') return; throw error }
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
    if ((sessionId || !sessionName) && rows.length === 1 && UUID.test(rows[0].id)) selected = rows[0]
    else if (sessionName && !sessionHint && !discoverActive) {
      const recovered = await recoverSessionName(db, profile, project, sessionName)
      if (recovered) selected = { id: recovered, name: sessionName }
    }
    if (!selected) return
  } finally { db.close() }
  const terminalId = recoverOwner ? await recoverTerminalOwner(profile, project, selected.id, { procRoot }) : undefined
  return { ...(terminalId ? { terminal_id: terminalId } : {}), session_id: selected.id, title: title(selected.name) || await readCodexTitle(path.join(profile, 'session_index.jsonl'), selected.id) }
}
