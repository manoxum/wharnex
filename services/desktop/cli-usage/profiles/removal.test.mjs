import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { accountProfiles } from './store.mjs'
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'
test('removed disk profiles stay removed across refresh, stale windows and a new request', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-remove-')); t.after(() => rm(home, { recursive: true, force: true }))
  const directory = path.join(home, '.wharnex/codex', ID)
  await mkdir(directory, { recursive: true })
  const seed = [{ id: ID, label: 'Trabalho' }]
  await accountProfiles({ engine: 'codex', seed }, { home })
  await accountProfiles({ engine: 'codex', forget: ID }, { home })
  assert.equal((await accountProfiles({ engine: 'codex', seed }, { home })).some(({ id }) => id === ID), false)
  assert.deepEqual(await readFile(path.join(home, '.wharnex/cli-account-labels.json'), 'utf8').then(JSON.parse).then((record) => record.forgotten.codex), [ID])
  // Explicitly naming that profile is the only resurrection operation.
  assert.equal((await accountProfiles({ engine: 'codex', profile: { id: ID, label: 'Restaurada' } }, { home })).some(({ id }) => id === ID), true)
})
test('default selection survives restart, stays per engine and resets when removed', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-default-')); t.after(() => rm(home, { recursive: true, force: true }))
  await mkdir(path.join(home, '.wharnex/codex', ID), { recursive: true })
  const selected = await accountProfiles({ engine: 'codex', defaultId: ID }, { home })
  assert.equal(selected.find(({ id }) => id === ID).isDefault, true)
  assert.equal((await accountProfiles({ engine: 'codex' }, { home })).find(({ id }) => id === ID).isDefault, true)
  assert.equal((await accountProfiles({ engine: 'claude' }, { home })).some(({ isDefault }) => isDefault), false)
  await accountProfiles({ engine: 'codex', forget: ID }, { home })
  assert.equal((await accountProfiles({ engine: 'codex' }, { home })).some(({ id }) => id === ID), false)
  await assert.rejects(accountProfiles({ engine: 'codex', defaultId: ID }, { home }), /não encontrada/)
})
test('refuses an unknown default and never changes profile content during removal', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-default-')); t.after(() => rm(home, { recursive: true, force: true }))
  await assert.rejects(accountProfiles({ engine: 'codex', defaultId: ID }, { home }), /não encontrada/)
  await mkdir(path.join(home, '.wharnex/codex', ID), { recursive: true })
  const marker = path.join(home, '.wharnex/codex', ID, 'history-fixture')
  await writeFile(marker, 'native history remains')
  await accountProfiles({ engine: 'codex', forget: ID }, { home })
  assert.equal(await readFile(marker, 'utf8'), 'native history remains')
})
test('forgetting a profile releases an active account slot without deleting its directory', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-slots-')); t.after(() => rm(home, { recursive: true, force: true }))
  const { installProfile } = await import('../account-share/files.mjs')
  for (let index = 0; index < 7; index++) await mkdir(path.join(home, '.wharnex/codex', `account-123e4567-e89b-12d3-a456-42661417400${index}`), { recursive: true })
  await assert.rejects(installProfile('codex', Buffer.from('synthetic'), { home }), /Limite/)
  await accountProfiles({ engine: 'codex', forget: ID }, { home })
  const created = await installProfile('codex', Buffer.from('synthetic'), { home })
  assert.match(created, /^account-/)
})
test('migrates a preferred profile selected in browser compatibility mode only once', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-preferred-')); t.after(() => rm(home, { recursive: true, force: true }))
  const seed = [{ id: ID, label: 'Trabalho', isDefault: true }]
  const result = await accountProfiles({ engine: 'codex', seed }, { home })
  assert.equal(result.find(({ id }) => id === ID).isDefault, true)
  await accountProfiles({ engine: 'codex', defaultId: 'default' }, { home })
  assert.equal((await accountProfiles({ engine: 'codex', seed }, { home })).some(({ isDefault }) => isDefault), false)
})
