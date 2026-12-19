import path from 'node:path'
import { claudeSessionProject } from './claude-project.mjs'
import { liveSessionIds } from './live-sessions.mjs'
import { applyTaskRegistry } from './task-registry.mjs'
import { stoppedTasks } from './stopped.mjs'
import { sessionWork } from './work-state.mjs'
import { entries, records } from './files.mjs'
import { clip, transcript } from './transcript.mjs'

// o último registo do subagente pode ser escrito milésimos depois de a paragem ser registada no histórico principal
const STOP_GRACE_MS = 5000

export async function claudeAgents(profile, sessionId, workOnly = false, taskRegistry, home) {
  const projects = path.join(profile, 'projects')
  const project = await claudeSessionProject(projects, sessionId)
  if (!project) return { agents: [], truncated: false }
  const parent = await records(path.join(project, `${sessionId}.jsonl`))
  const work = sessionWork(parent.rows, 'claude')
  await applyTaskRegistry(taskRegistry, parent.rows.find((row) => typeof row.cwd === 'string')?.cwd, work, path.basename(project), home)
  if (workOnly) {
    if (work.state === 'working' && process.platform === 'linux') work.live = (await liveSessionIds('claude', profile)).includes(sessionId)
    return { agents: [], truncated: parent.truncated, work }
  }
  const reported = new Map()
  // parados pelo utilizador (TaskStop): o histórico acaba a meio, sem `end_turn`, e o registo da paragem pode estar fora da janela lida
  for (const [id, at] of await stoppedTasks(path.join(project, `${sessionId}.jsonl`))) reported.set(id, { state: 'stopped', at, stopped: true })
  for (const row of parent.rows) {
    const result = row.toolUseResult
    if (result?.agentId && ['completed', 'async_launched', 'failed'].includes(result.status)) reported.set(result.agentId, { state: ({ completed: 'completed', async_launched: 'working', failed: 'failed' })[result.status], at: row.timestamp || '' })
    if (row.data?.type === 'agent_progress' && row.data.agentId) reported.set(row.data.agentId, { state: 'working', at: row.timestamp || '' })
  }
  const directory = path.join(project, sessionId, 'subagents')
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
      state: meta.finished === true ? 'completed' : status && (!turns.at || status.at >= turns.at || (status.stopped && Date.parse(turns.at) - Date.parse(status.at) < STOP_GRACE_MS)) ? status.state : turns.state, updatedAt: turns.at, model: turns.model, effort: turns.effort,
      messages: turns.messages, truncated: read.truncated || turns.truncated })
  }
  return { agents, truncated: found.length > 64 || parent.truncated, work }
}
