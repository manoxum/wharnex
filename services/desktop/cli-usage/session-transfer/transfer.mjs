import os from 'node:os'
import { realpath } from 'node:fs/promises'
import path from 'node:path'
import { cliHome } from '../homes.mjs'
import { UUID, noLinks, prepareDirectory, stateFile, historyRelative } from './paths.mjs'
import { inventory, legacySession, copyLineage } from './rollouts.mjs'
import { snapshot, capture, merge } from './sqlite.mjs'

/** Explicit human profile switch: copy one native conversation, never credentials or logs. */
export async function transferCodexSession({ from, to, sessionId, projectPath }, { home = os.homedir(), env = process.env } = {}) {
  if (from === to || (sessionId && !UUID.test(sessionId)) || !path.isAbsolute(projectPath || '')) throw new Error('Transferência de sessão Codex inválida.')
  const source = cliHome('codex', from, { home, env })
  const target = cliHome('codex', to, { home, env })
  await noLinks(source)
  await noLinks(target, true)
  const project = await realpath(projectPath)
  const sourceState = from === 'default' && env.CODEX_SQLITE_HOME ? env.CODEX_SQLITE_HOME : source
  const targetState = to === 'default' && env.CODEX_SQLITE_HOME ? env.CODEX_SQLITE_HOME : target
  const database = await stateFile(sourceState)
  const indexed = database && snapshot(database, sessionId, project)
  const files = await inventory(source)
  const current = indexed?.thread || await legacySession(files, sessionId, project)
  historyRelative(source, current.rollout_path)
  const rolloutID = path.basename(current.rollout_path).match(/([0-9a-f-]{36})\.jsonl(?:\.zst)?$/i)?.[1]
  const mainPath = files.get(rolloutID) || current.rollout_path
  await noLinks(mainPath)
  await copyLineage(source, target, mainPath, files, current.id)
  if (indexed) {
    const state = capture(database, [current.id])
    await prepareDirectory(targetState)
    await merge(state, path.join(targetState, path.basename(database)), source, target)
  }
  return { session_id: current.id }
}
