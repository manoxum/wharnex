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
  const directory = path.join(project, '.harness/cli-attachments', CHAT)
  await mkdir(directory, { recursive: true })
  const registry = { chatId: CHAT, cycleId: CYCLE, projectPath: project, fileName: '20261202-155000.000-wharnex-tasks.json' }
  const file = path.join(directory, registry.fileName)
  const task = { id: 'one', title: 'Implement task', status: 'in_progress' }
  const save = (values = {}) => writeFile(file, JSON.stringify({ schema: 'wharnex.cli-tasks/v1', chat_id: CHAT, cycle_id: CYCLE, tasks: [task], ...values }))
  await save()
  const work = { tasks: [], state: 'working' }
  await applyTaskRegistry(registry, project, work)
  assert.equal(work.tasks[0].source, 'WharnexTodo'); assert.equal(work.tasks[0].status, 'in_progress')
  assert.equal(work.registryId, CYCLE)
  for (const values of [{ cycle_id: CHAT }, { tasks: [{ ...task, status: 'invented' }] }]) {
    await save(values)
    const invalid = { tasks: [] }; await applyTaskRegistry(registry, project, invalid)
    assert.ok(invalid.taskError); assert.deepEqual(invalid.tasks, [])
  }
  await rm(file); await symlink(path.join(project, 'private.json'), file)
  const linked = { tasks: [] }; await applyTaskRegistry(registry, project, linked)
  assert.ok(linked.taskError)
  await assert.rejects(applyTaskRegistry({ ...registry, fileName: '../../private.json' }, project, {}), /inválido/)
})
