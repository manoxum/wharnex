import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { claudeSessionProject } from './claude-project.mjs'

const ID = '123e4567-e89b-12d3-a456-426614174000'
async function profile(t) {
  const projects = await mkdtemp(path.join(os.tmpdir(), 'wharnex-claude-project-'))
  t.after(() => rm(projects, { recursive: true, force: true }))
  for (const name of ['-a', '-b', '-c']) await mkdir(path.join(projects, name))
  return projects
}

test('remembers the project of a session, follows a moved history and re-checks ambiguity', async (t) => {
  const projects = await profile(t)
  let clock = 1000
  const options = { now: () => clock }
  assert.equal(await claudeSessionProject(projects, ID, options), undefined)
  await writeFile(path.join(projects, '-a', `${ID}.jsonl`), '{}\n')
  assert.equal(await claudeSessionProject(projects, ID, options), path.join(projects, '-a'))
  await rename(path.join(projects, '-a', `${ID}.jsonl`), path.join(projects, '-b', `${ID}.jsonl`))
  assert.equal(await claudeSessionProject(projects, ID, options), path.join(projects, '-b'))
  await writeFile(path.join(projects, '-c', `${ID}.jsonl`), '{}\n')
  assert.equal(await claudeSessionProject(projects, ID, options), path.join(projects, '-b'))
  clock += 30_000
  await assert.rejects(claudeSessionProject(projects, ID, options), /ambígua entre projetos/)
})

test('a session found in two projects is refused on the first read', async (t) => {
  const projects = await profile(t)
  for (const name of ['-a', '-b']) await writeFile(path.join(projects, name, `${ID}.jsonl`), '{}\n')
  await assert.rejects(claudeSessionProject(projects, ID), /ambígua entre projetos/)
})
