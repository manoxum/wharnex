import { realpath } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import os from 'node:os'
import path from 'node:path'
import { cliHome } from '../homes.mjs'
import { noLinks, stateFile, UUID } from '../session-transfer/paths.mjs'
import { readCodexTitles } from '../session-transfer/codex-title.mjs'

/** Human recovery inventory: native identity/name only, confined to one account and project. */
export async function listNativeSessions({ engine, accountId, projectPath }, { home = os.homedir(), env = process.env } = {}) {
  if (engine !== 'codex' || !path.isAbsolute(projectPath || '') || projectPath.length > 4096) throw new Error('Consulta de sessões CLI inválida.')
  const profile = cliHome(engine, accountId, { home, env })
  await noLinks(profile)
  const project = await realpath(projectPath)
  const database = await stateFile(accountId === 'default' && env.CODEX_SQLITE_HOME ? env.CODEX_SQLITE_HOME : profile)
  if (!database) return []
  const db = new DatabaseSync(database, { readOnly: true, timeout: 1500 })
  let rows
  try {
    const fields = db.prepare('PRAGMA table_info(threads)').all().map(({ name }) => name)
    rows = db.prepare(`SELECT id,${fields.includes('name') ? 'name' : 'NULL AS name'} FROM threads WHERE cwd=? AND archived=0 ${fields.includes('source') ? "AND source='cli'" : ''} ORDER BY id DESC LIMIT 128`).all(project)
  } finally { db.close() }
  const names = await readCodexTitles(path.join(profile, 'session_index.jsonl'), new Set(rows.map(({ id }) => id)))
  return rows.filter(({ id }) => UUID.test(id)).map(({ id, name }) => ({ session_id: id, title: typeof name === 'string' && name.trim() ? name.replace(/\s+/g, ' ').trim().slice(0, 200) : names.get(id) || '' }))
}
export function registerNativeSessionsIPC({ ipcMain, trustedSender }) {
  ipcMain.handle('wharnex:cli-usage:native-sessions', (event, request) => {
    trustedSender(event)
    return listNativeSessions({ engine: request?.engine, accountId: request?.accountId, projectPath: request?.projectPath })
  })
}
