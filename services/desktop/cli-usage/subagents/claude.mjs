import path from 'node:path'
import { activeNativeSessionIds } from '../session-transfer/index.mjs'
import { applyTaskRegistry } from './task-registry.mjs'
import { sessionWork } from './work-state.mjs'
import { entries, records } from './files.mjs'
import { clip, transcript } from './transcript.mjs'

export async function claudeAgents(profile, sessionId, workOnly = false, taskRegistry) {
  const projects = path.join(profile, 'projects')
  const directories = await entries(projects, true)
  if (directories.length > 2000) throw new Error('Demasiados projetos no perfil Claude.')
  const matches = []
  for (const entry of directories) {
    if (!entry.isDirectory() || entry.isSymbolicLink()) continue
    const base = path.join(projects, entry.name)
    const found = (await entries(base)).some((file) => file.name === `${sessionId}.jsonl` && file.isFile() && !file.isSymbolicLink())
    if (found) matches.push(base)
  }
  if (!matches.length) return { agents: [], truncated: false }
  if (matches.length !== 1) throw new Error('A sessão Claude é ambígua entre projetos.')
  const parent = await records(path.join(matches[0], `${sessionId}.jsonl`))
  const work = sessionWork(parent.rows, 'claude')
  await applyTaskRegistry(taskRegistry, parent.rows.find((row) => typeof row.cwd === 'string')?.cwd, work, path.basename(matches[0]))
  if (workOnly) {
    if (work.state === 'working' && process.platform === 'linux') work.live = (await activeNativeSessionIds('claude', profile)).includes(sessionId)
    return { agents: [], truncated: parent.truncated, work }
  }
  const reported = new Map()
  for (const row of parent.rows) {
    const result = row.toolUseResult
    if (result?.agentId && ['completed', 'async_launched', 'failed'].includes(result.status)) reported.set(result.agentId, { state: ({ completed: 'completed', async_launched: 'working', failed: 'failed' })[result.status], at: row.timestamp || '' })
    if (row.data?.type === 'agent_progress' && row.data.agentId) reported.set(row.data.agentId, { state: 'working', at: row.timestamp || '' })
  }
  const directory = path.join(matches[0], sessionId, 'subagents')
  const found = []
  let visited = 0
  const walk = async (dir, depth = 0) => {
    if (depth > 4) return
    for (const entry of await entries(dir, true)) {
      if (++visited > 1000) throw new Error('Demasiados registos de subagentes Claude.')
      if (entry.isSymbolicLink()) throw new Error('Symlink no histórico do subagente.')
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) await walk(file, depth + 1)
      else if (/^agent-[A-Za-z0-9_-]{1,100}\.jsonl$/.test(entry.name)) found.push(file)
    }
  }
  await walk(directory)
  const agents = []
  for (const file of found.slice(-64)) {
    const read = await records(file)
    const turns = transcript(read.rows, 'claude')
    const meta = (await records(file.replace(/\.jsonl$/, '.meta.json'), true)).rows[0] || {}
    const id = path.basename(file).slice(6, -6)
    const status = reported.get(id)
    const task = turns.messages.find((message) => message.role === 'user')?.text
    agents.push({ id, parentId: sessionId, name: clip(meta.description || task || id, 160), kind: clip(meta.agentType, 80), depth: 1,
      state: meta.finished === true ? 'completed' : status && (!turns.at || status.at >= turns.at) ? status.state : turns.state, updatedAt: turns.at, model: turns.model, effort: turns.effort,
      messages: turns.messages, truncated: read.truncated || turns.truncated })
  }
  return { agents, truncated: found.length > 64 || parent.truncated, work }
}
