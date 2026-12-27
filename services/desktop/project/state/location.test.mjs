import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { projectStateDirectory } from './location.mjs'

test('resolves backend-owned state, disambiguates names and rejects symlinks and ownership mismatches', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-project-state-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const project = path.join(home, 'source/project')
  await mkdir(project, { recursive: true })
  const state = path.join(home, '.wharnex/project')
  await mkdir(state, { recursive: true })
  await writeFile(path.join(state, '.wharnex-project'), project)
  assert.equal(await projectStateDirectory(project, home), state)
  const second = path.join(home, 'other/project')
  await mkdir(second, { recursive: true })
  await assert.rejects(projectStateDirectory(second, home))
  const suffix = createHash('sha256').update(second).digest('hex').slice(0, 16)
  const otherState = `${state}-${suffix}`
  await mkdir(otherState)
  await writeFile(path.join(otherState, '.wharnex-project'), second)
  assert.equal(await projectStateDirectory(second, home), otherState)
  await rm(otherState, { recursive: true })
  await symlink(state, otherState)
  await assert.rejects(projectStateDirectory(second, home), /real/)
  await rm(path.join(state, '.wharnex-project'))
  await symlink(path.join(home, 'private'), path.join(state, '.wharnex-project'))
  await assert.rejects(projectStateDirectory(project, home), /inválida/)
})

test('an existing CLI account directory cannot be claimed as project state', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-global-state-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const project = path.join(home, 'source/codex')
  await mkdir(project, { recursive: true })
  const global = path.join(home, '.wharnex/codex')
  await mkdir(global, { recursive: true })
  const suffix = createHash('sha256').update(project).digest('hex').slice(0, 16)
  const state = `${global}-${suffix}`
  await mkdir(state)
  await writeFile(path.join(state, '.wharnex-project'), project)
  assert.equal(await projectStateDirectory(project, home), state)
})

test('a bound live generation reads legacy state without requiring an initialized home tree', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-bound-state-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const project = path.join(home, 'source/project'), legacy = path.join(project, '.harness')
  await mkdir(legacy, { recursive: true })
  assert.equal(await projectStateDirectory(project, home, { deferLegacy: true }), legacy)
  const external = path.join(home, '.wharnex/project')
  await mkdir(external, { recursive: true })
  await writeFile(path.join(external, '.wharnex-project'), project)
  await mkdir(path.join(legacy, 'logs'))
  await mkdir(path.join(legacy, 'run'))
  await writeFile(path.join(legacy, 'run/launcher.lock'), '')
  assert.equal(await projectStateDirectory(project, home, { deferLegacy: true }), external)
  for (const name of ['run/electron.pid', 'env']) {
    await writeFile(path.join(legacy, name), '1')
    await assert.rejects(projectStateDirectory(project, home, { deferLegacy: true }), /dois estados/)
    await rm(path.join(legacy, name))
  }
  await rm(legacy, { recursive: true })
  assert.equal(await projectStateDirectory(project, home, { deferLegacy: true }), external)
})
