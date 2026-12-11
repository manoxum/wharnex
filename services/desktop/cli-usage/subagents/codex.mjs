import { applyTaskRegistry } from './task-registry.mjs'
import { sessionWork } from './work-state.mjs'
import { DatabaseSync } from 'node:sqlite'
import { stateFile, historyRelative, UUID } from '../session-transfer/index.mjs'
import { liveSessionIds } from './live-sessions.mjs'
import { records } from './files.mjs'
import { clip, collabStates, transcript } from './transcript.mjs'

export async function codexAgents(profile, sessionId, stateRoot, workOnly = false, taskRegistry, home) {
  const file = await stateFile(stateRoot)
  if (!file) throw new Error('O índice nativo Codex ainda não está disponível.')
  const db = new DatabaseSync(file, { readOnly: true, timeout: 1000 })
  let main, children = [], truncated = false
  try {
    const fields = db.prepare('PRAGMA table_info(threads)').all().map((field) => field.name)
    if (!fields.includes('source')) throw new Error('Esta versão do índice Codex não identifica subagentes.')
    main = db.prepare('SELECT id,cwd,rollout_path FROM threads WHERE id=?').get(sessionId)
    if (!main) return { agents: [], truncated: false }
    const extra = ['name', 'agent_nickname', 'agent_role'].filter((name) => fields.includes(name))
    const columns = ['id', 'source', 'rollout_path', ...extra].join(',')
    let parents = workOnly ? [] : [sessionId]
    const seen = new Set(parents)
    for (let depth = 1; parents.length && depth <= 8; depth++) {
      const rows = db.prepare(`SELECT ${columns} FROM threads WHERE CASE WHEN json_valid(source) THEN json_extract(source,'$.subagent.thread_spawn.parent_thread_id') END IN (${parents.map(() => '?')}) LIMIT 65`).all(...parents)
      parents = []
      for (const row of rows) {
        if (!UUID.test(row.id) || seen.has(row.id)) continue
        if (children.length >= 64) { truncated = true; break }
        seen.add(row.id); parents.push(row.id)
        children.push({ ...row, depth })
      }
      if (depth === 8 && parents.length) truncated = true
    }
  } finally { db.close() }
  historyRelative(profile, main.rollout_path)
  const parent = await records(main.rollout_path, true)
  const rootMeta = parent.rows.find((item) => item.type === 'session_meta')?.payload
  if (parent.rows.length && (!rootMeta || rootMeta.id !== sessionId || rootMeta.cwd !== main.cwd)) throw new Error('O índice nativo aponta para outra sessão.')
  const work = sessionWork(parent.rows, 'codex')
  await applyTaskRegistry(taskRegistry, main.cwd, work, undefined, home)
  if (workOnly) {
    if (work.state === 'working' && process.platform === 'linux') work.live = (await liveSessionIds('codex', profile, main.cwd)).includes(sessionId)
    return { agents: [], truncated: parent.truncated, work }
  }
  const states = collabStates(parent.rows)
  const agents = []
  for (const row of children) {
    const spawn = JSON.parse(row.source).subagent.thread_spawn
    historyRelative(profile, row.rollout_path)
    const read = await records(row.rollout_path, true)
    const meta = read.rows.find((item) => item.type === 'session_meta')?.payload
    if (meta && (meta.id !== row.id || meta.source?.subagent?.thread_spawn?.parent_thread_id !== spawn.parent_thread_id)) throw new Error('O índice nativo não corresponde ao subagente.')
    const turns = transcript(read.rows, 'codex')
    const reported = states.get(row.id)
    const status = reported && (!turns.at || reported.at > turns.at) ? reported.state : turns.state
    for (const [id, value] of collabStates(read.rows)) states.set(id, value)
    agents.push({ id: row.id, parentId: spawn.parent_thread_id, name: clip(row.name || spawn.task_name || spawn.agent_nickname || row.agent_nickname || row.id, 160),
      kind: clip(spawn.agent_role || row.agent_role, 80), depth: row.depth, state: status, updatedAt: turns.at || reported?.at || '', model: turns.model, effort: turns.effort,
      messages: turns.messages, truncated: read.truncated || turns.truncated })
  }
  return { agents, truncated: truncated || parent.truncated, work }
}
