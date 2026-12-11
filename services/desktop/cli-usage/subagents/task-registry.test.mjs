import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { applyTaskRegistry } from './task-registry.mjs'
const CHAT = '123e4567-e89b-12d3-a456-426614174000', CYCLE = '123e4567-e89b-12d3-a456-426614174001'
test('reads only the exact registered task data and rejects wrong cycles, symlinks and invalid statuses', async (t) => {
  const project = await mkdtemp(path.join(os.tmpdir(), 'wharnex-task-registry-'))
  t.after(() => rm(project, { recursive: true, force: true }))
  const directory = path.join(project, 'home/.wharnex', path.basename(project), 'cli-attachments', CHAT)
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, '../..', '.wharnex-project'), project)
  const registry = { chatId: CHAT, cycleId: CYCLE, projectPath: project, fileName: '20261202-155000.000-wharnex-tasks.json' }
  const file = path.join(directory, registry.fileName)
  const task = { id: 'one', title: 'Implement task', status: 'in_progress' }
  const save = (values = {}) => writeFile(file, JSON.stringify({ schema: 'wharnex.cli-tasks/v1', chat_id: CHAT, cycle_id: CYCLE, tasks: [task], ...values }))
  await save()
  const work = { tasks: [], state: 'working' }
  await applyTaskRegistry(registry, project, work, undefined, path.join(project, 'home'))
  assert.equal(work.tasks[0].source, 'WharnexTodo'); assert.equal(work.tasks[0].status, 'in_progress')
  assert.equal(work.registryId, CYCLE)
  for (const values of [{ cycle_id: CHAT }, { tasks: [{ ...task, status: 'invented' }] }]) {
    await save(values)
    const invalid = { tasks: [] }; await applyTaskRegistry(registry, project, invalid, undefined, path.join(project, 'home'))
    assert.ok(invalid.taskError); assert.deepEqual(invalid.tasks, [])
  }
  await rm(file); await symlink(path.join(project, 'private.json'), file)
  const linked = { tasks: [] }; await applyTaskRegistry(registry, project, linked, undefined, path.join(project, 'home'))
  assert.ok(linked.taskError)
  await assert.rejects(applyTaskRegistry({ ...registry, fileName: '../../private.json' }, project, {}), /inválido/)
})

test('an untouched empty registry preserves native CLI tasks for the current cycle', async (t) => {
  const project = await mkdtemp(path.join(os.tmpdir(), 'wharnex-native-tasks-'))
  t.after(() => rm(project, { recursive: true, force: true }))
  const directory = path.join(project, 'home/.wharnex', path.basename(project), 'cli-attachments', CHAT)
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, '../..', '.wharnex-project'), project)
  const fileName = '20261202-155000.000-wharnex-tasks.json'
  await writeFile(path.join(directory, fileName), JSON.stringify({ schema: 'wharnex.cli-tasks/v1', chat_id: CHAT, cycle_id: CYCLE, tasks: [] }))
  for (const source of ['update_plan', 'TodoWrite', 'TaskCreate']) {
    const tasks = [{ id: 'one', title: 'Fix native tracking', status: 'in_progress', source }]
    const work = { tasks, tasksAt: '2026-12-02T16:00:00Z', cycleAt: '2026-12-02T15:59:00Z' }
    await applyTaskRegistry({ chatId: CHAT, cycleId: CYCLE, fileName, projectPath: project }, project, work, undefined, path.join(project, 'home'))
    assert.deepEqual(work.tasks, tasks, source)
    assert.equal(work.tasksAt, '2026-12-02T16:00:00Z')
  }
  const stale = { tasks: [{ id: 'old', title: 'Previous cycle', status: 'in_progress' }], tasksAt: '2026-12-02T15:49:59Z' }
  await applyTaskRegistry({ chatId: CHAT, cycleId: CYCLE, fileName, projectPath: project }, project, stale, undefined, path.join(project, 'home'))
  assert.deepEqual(stale.tasks, [], 'a fresh registry cannot revive tasks from before its creation')
  const authoritative = [{ id: 'registry', title: 'Registry task', status: 'completed' }]
  await writeFile(path.join(directory, fileName), JSON.stringify({ schema: 'wharnex.cli-tasks/v1', chat_id: CHAT, cycle_id: CYCLE, tasks: authoritative }))
  const work = { tasks: [{ id: 'native', title: 'Native task', status: 'in_progress' }] }
  await applyTaskRegistry({ chatId: CHAT, cycleId: CYCLE, fileName, projectPath: project }, project, work, undefined, path.join(project, 'home'))
  assert.deepEqual(work.tasks, authoritative.map((task) => ({ ...task, source: 'WharnexTodo' })))
})

test('tolerates numeric ids, common status spellings and long titles, and names a changed cycle_id', async (t) => {
  const project = await mkdtemp(path.join(os.tmpdir(), 'wharnex-task-lenient-'))
  t.after(() => rm(project, { recursive: true, force: true }))
  const directory = path.join(project, 'home/.wharnex', path.basename(project), 'cli-attachments', CHAT)
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, '../..', '.wharnex-project'), project)
  const fileName = '20261202-155000.000-wharnex-tasks.json'
  const registry = { chatId: CHAT, cycleId: CYCLE, fileName, projectPath: project }
  const write = (cycle_id, tasks) => writeFile(path.join(directory, fileName), JSON.stringify({ schema: 'wharnex.cli-tasks/v1', chat_id: CHAT, cycle_id, tasks }))
  await write(CYCLE, [{ id: 1, title: 'x'.repeat(900), status: 'todo' }, { id: '2', title: 'Two', status: 'Done' }])
  const work = { tasks: [] }; await applyTaskRegistry(registry, project, work, undefined, path.join(project, 'home'))
  assert.deepEqual(work.tasks.map((task) => [task.id, task.status, task.title.length]), [['1', 'pending', 500], ['2', 'completed', 3]])
  await write(CHAT, [])
  const changed = { tasks: [] }; await applyTaskRegistry(registry, project, changed, undefined, path.join(project, 'home'))
  assert.match(changed.taskError, /cycle_id/)
}) 
