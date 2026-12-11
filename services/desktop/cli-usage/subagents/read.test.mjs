import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { readSubagents } from './read.mjs'
import { registerSubagentIPC } from './index.mjs'

const ROOT = '123e4567-e89b-12d3-a456-426614174000'
const CHILD = '123e4567-e89b-12d3-a456-426614174001'
const OTHER = '123e4567-e89b-12d3-a456-426614174002'
async function fixture(t) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-agents-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const write = async (file, rows) => { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, rows.map((row) => JSON.stringify(row)).join('\n') + '\n') }
  return { home, write, options: { home, env: {} } }
}
const event = (type, extra = {}, timestamp = '2026-12-02T14:00:00Z') => ({ type: 'event_msg', timestamp, payload: { type, ...extra } })
const meta = (id, parent) => ({ type: 'session_meta', payload: { id, cwd: '/project', ...(parent ? { source: { subagent: { thread_spawn: { parent_thread_id: parent } } } } : {}) } })
const text = (value) => ({ type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: value }] } })
async function codexFixture(t) {
  const f = await fixture(t), profile = path.join(f.home, '.codex')
  const file = (id) => path.join(profile, 'sessions', `rollout-${id}.jsonl`)
  await f.write(file(ROOT), [meta(ROOT)])
  await f.write(file(CHILD), [meta(CHILD, ROOT), event('task_started'), text('native child output')])
  await f.write(file(OTHER), [meta(OTHER), text('unrelated private chat')])
  const db = new DatabaseSync(path.join(profile, 'state_5.sqlite'))
  db.exec('CREATE TABLE threads (id TEXT PRIMARY KEY,cwd TEXT,source TEXT,rollout_path TEXT,name TEXT)')
  const insert = (id, parent) => db.prepare('INSERT INTO threads (id,cwd,source,rollout_path,name) VALUES (?,?,?,?,?)').run(id, '/project', parent ? JSON.stringify({ subagent: { thread_spawn: { parent_thread_id: parent, agent_role: 'explorer' } } }) : 'cli', file(id), id === CHILD ? 'Inspect login' : 'root')
  insert(ROOT); insert(CHILD, ROOT); insert(OTHER)
  db.close()
  return { ...f, profile, file, query: { engine: 'codex', accountId: 'default', sessionId: ROOT } }
}

test('Codex lists only descendants, returns no transcript on summary reads and follows task completion', async (t) => {
  const f = await codexFixture(t)
  const list = await readSubagents(f.query, f.options)
  assert.equal(list.agents.length, 1)
  assert.equal(list.agents[0].state, 'working')
  assert.equal(list.agents[0].name, 'Inspect login')
  assert.equal(list.agents[0].messages, undefined)
  assert.equal(list.transcript, undefined)
  const selected = await readSubagents({ ...f.query, agentId: CHILD }, f.options)
  assert.equal(selected.transcript.messages[0].text, 'native child output')
  await f.write(f.file(CHILD), [meta(CHILD, ROOT), event('task_started'), event('task_complete'), text('done')])
  assert.equal((await readSubagents(f.query, f.options)).agents[0].state, 'completed')
  await assert.rejects(readSubagents({ ...f.query, agentId: OTHER }, f.options), /não pertence/)
})

test('Codex rejects an index pointing outside the account or at another native session', async (t) => {
  const f = await codexFixture(t)
  const db = new DatabaseSync(path.join(f.profile, 'state_5.sqlite'))
  db.prepare('UPDATE threads SET rollout_path=? WHERE id=?').run(f.file(OTHER), ROOT); db.close()
  await assert.rejects(readSubagents(f.query, f.options), /outra sessão/)
  const second = new DatabaseSync(path.join(f.profile, 'state_5.sqlite'))
  second.prepare('UPDATE threads SET rollout_path=? WHERE id=?').run('/etc/passwd', ROOT); second.close()
  await assert.rejects(readSubagents(f.query, f.options), /fora do perfil/)
})

test('Codex refuses symlink transcripts and ignores private reasoning in visible messages', async (t) => {
  const f = await codexFixture(t)
  await f.write(f.file(CHILD), [meta(CHILD, ROOT), { type: 'response_item', payload: { type: 'reasoning', content: [{ type: 'text', text: 'private reasoning' }] } }, text('<script>visible literal</script>')])
  const result = await readSubagents({ ...f.query, agentId: CHILD }, f.options)
  assert.deepEqual(result.transcript.messages.map((message) => message.text), ['<script>visible literal</script>'])
  await rm(f.file(CHILD)); await symlink(f.file(OTHER), f.file(CHILD))
  await assert.rejects(readSubagents(f.query, f.options), /Symlink/)
})

test('Claude reads per-session subagents and explicit native parent completion with pretty metadata', async (t) => {
  const f = await fixture(t), base = path.join(f.home, '.claude/projects/-project')
  await f.write(path.join(base, `${ROOT}.jsonl`), [{ type: 'user', timestamp: '2026-12-02T15:00:00Z', toolUseResult: { agentId: 'abc', status: 'completed' } }])
  const child = path.join(base, ROOT, 'subagents/agent-abc.jsonl')
  await f.write(child, [{ type: 'user', message: { content: 'Inspect routes' } }, { type: 'assistant', message: { content: [{ type: 'text', text: 'Routes inspected' }, { type: 'thinking', thinking: 'do not expose' }] } }])
  await writeFile(child.replace('.jsonl', '.meta.json'), JSON.stringify({ description: 'Route inspector', agentType: 'Explore' }, null, 2))
  const query = { engine: 'claude', accountId: 'default', sessionId: ROOT, agentId: 'abc' }
  const result = await readSubagents(query, f.options)
  assert.equal(result.agents[0].state, 'completed')
  assert.equal(result.agents[0].name, 'Route inspector')
  assert.deepEqual(result.transcript.messages.map((message) => message.text), ['Inspect routes', 'Routes inspected'])
  await assert.rejects(readSubagents({ ...query, agentId: 'foreign' }, f.options), /não pertence/)
})

test('rejects malformed identities, engines and untrusted IPC before reading native files', async (t) => {
  const f = await fixture(t)
  for (const query of [{ engine: 'claude', accountId: '../secret', sessionId: ROOT }, { engine: 'forged', accountId: 'default', sessionId: ROOT }, { engine: 'claude', accountId: 'default', sessionId: '../secret' }]) await assert.rejects(readSubagents(query, f.options))
  let handler
  registerSubagentIPC({ ipcMain: { handle: (_name, fn) => { handler = fn } }, trustedSender: () => { throw new Error('untrusted') } })
  await assert.rejects(handler({}, { engine: 'claude', sessionId: ROOT }), /untrusted/)
})

test('follows nested Codex descendants in another working directory without including unrelated chats', async (t) => {
  const f = await codexFixture(t), nested = '123e4567-e89b-12d3-a456-426614174003'
  await f.write(f.file(nested), [{ ...meta(nested, CHILD), payload: { ...meta(nested, CHILD).payload, cwd: '/worktree' } }, event('task_started')])
  const db = new DatabaseSync(path.join(f.profile, 'state_5.sqlite'))
  db.prepare('INSERT INTO threads (id,cwd,source,rollout_path,name) VALUES (?,?,?,?,?)').run(nested, '/worktree', JSON.stringify({ subagent: { thread_spawn: { parent_thread_id: CHILD } } }), f.file(nested), 'Nested worker')
  db.close()
  const result = await readSubagents(f.query, f.options)
  assert.deepEqual(result.agents.map((agent) => [agent.id, agent.depth]), [[CHILD, 1], [nested, 2]])
})

test('keeps unknown status separate and clips/truncates large visible transcripts', async (t) => {
  const f = await codexFixture(t)
  await f.write(f.file(CHILD), [meta(CHILD, ROOT), ...Array.from({ length: 180 }, () => text('x'.repeat(5000)))])
  const result = await readSubagents({ ...f.query, agentId: CHILD }, f.options)
  assert.equal(result.agents[0].state, 'unknown')
  assert.equal(result.transcript.truncated, true)
  assert.ok(result.transcript.messages.length <= 160)
  assert.ok(result.transcript.messages.every((message) => message.text.length <= 4000))
  assert.ok(result.transcript.messages.reduce((sum, message) => sum + Buffer.byteLength(message.text), 0) <= 256 * 1024)
})

test('both native work readers retain planning-tool tasks when the registry is still empty', async (t) => {
  const f = await codexFixture(t)
  const project = path.join(f.home, 'project')
  const cycleId = '123e4567-e89b-12d3-a456-426614174004'
  const fileName = '20261202-140000.000-wharnex-tasks.json'
  await mkdir(project, { recursive: true })
  const state = path.join(f.home, '.wharnex/project')
  await mkdir(state, { recursive: true })
  await writeFile(path.join(state, '.wharnex-project'), project)
  await f.write(path.join(state, 'cli-attachments', ROOT, fileName), [{ schema: 'wharnex.cli-tasks/v1', chat_id: ROOT, cycle_id: cycleId, tasks: [] }])
  const db = new DatabaseSync(path.join(f.profile, 'state_5.sqlite'))
  db.prepare('UPDATE threads SET cwd=? WHERE id=?').run(project, ROOT); db.close()
  await f.write(f.file(ROOT), [{ type: 'session_meta', payload: { id: ROOT, cwd: project } }, event('task_started'),
    { type: 'response_item', timestamp: '2026-12-02T14:01:00Z', payload: { type: 'function_call', name: 'update_plan', arguments: JSON.stringify({ plan: [{ step: 'Native Codex task', status: 'in_progress' }] }) } }])
  const base = path.join(f.home, '.claude/projects', project.replace(/[^A-Za-z0-9]/g, '-'))
  await f.write(path.join(base, `${ROOT}.jsonl`), [{ type: 'user', cwd: project, timestamp: '2026-12-02T14:00:00Z', message: { content: 'Implement' } },
    { type: 'assistant', timestamp: '2026-12-02T14:01:00Z', message: { content: [{ type: 'tool_use', name: 'TodoWrite', input: { todos: [{ content: 'Native Claude task', status: 'in_progress' }] } }] } }])
  const taskRegistry = { chatId: ROOT, cycleId, fileName, projectPath: project }
  for (const engine of ['codex', 'claude']) {
    const result = await readSubagents({ ...f.query, engine, workOnly: true, taskRegistry }, f.options)
    assert.equal(result.work.tasks.length, 1, engine)
    assert.equal(result.work.tasks[0].status, 'in_progress')
    assert.equal(result.work.tasks[0].title, engine === 'codex' ? 'Native Codex task' : 'Native Claude task')
    assert.equal(result.work.tasksAt, '2026-12-02T14:01:00Z')
    assert.equal(result.work.taskError, undefined)
  }
})
