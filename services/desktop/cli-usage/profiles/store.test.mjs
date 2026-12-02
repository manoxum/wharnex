import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, symlink, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { accountProfiles } from './store.mjs'
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'

test('display names survive a fresh renderer origin and generic disk discovery', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-labels-')); t.after(() => rm(home, { recursive: true, force: true }))
  const options = { home }
  await mkdir(path.join(home, '.wharnex/codex', ID), { recursive: true })
  await accountProfiles({ engine: 'codex', seed: [{ id: ID, label: 'Trabalho' }] }, options)
  assert.deepEqual(await accountProfiles({ engine: 'codex' }, options), [{ id: 'default', label: 'Predefinida' }, { id: ID, label: 'Trabalho' }])
  await accountProfiles({ engine: 'codex', profile: { id: 'default', label: 'Pessoal' } }, options)
  await accountProfiles({ engine: 'codex', seed: [{ id: ID, label: 'Conta 123e4567' }] }, options)
  assert.equal((await accountProfiles({ engine: 'codex' }, options))[1].label, 'Trabalho')
  assert.equal((await accountProfiles({ engine: 'claude' }, options))[0].label, 'Predefinida')
  const file = path.join(home, '.wharnex/cli-account-labels.json')
  assert.equal((await stat(file)).mode & 0o777, 0o600)
  assert.equal((await readFile(file, 'utf8')).includes('credentials'), false)
  await Promise.all([accountProfiles({ engine: 'codex', profile: { id: ID, label: 'Novo nome' } }, options), accountProfiles({ engine: 'claude', profile: { id: 'default', label: 'Claude pessoal' } }, options)])
  assert.equal((await accountProfiles({ engine: 'codex' }, options))[1].label, 'Novo nome')
})

test('refuses traversal, symlinks and unsafe labels without reading CLI files', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-labels-')); t.after(() => rm(home, { recursive: true, force: true }))
  for (const profile of [{ id: '../auth.json', label: 'Name' }, { id: ID, label: 'bad\nname' }]) await assert.rejects(accountProfiles({ engine: 'codex', profile }, { home }))
  await mkdir(path.join(home, '.wharnex'))
  await symlink('/outside/secret', path.join(home, '.wharnex/cli-account-labels.json'))
  await assert.rejects(accountProfiles({ engine: 'codex' }, { home }), /Symlink/)
})
