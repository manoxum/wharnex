import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, stat, symlink } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createAccountShareOperations } from './operations.mjs'
import { registerAccountShareIPC } from './index.mjs'

async function fixture(t, engine) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'wharnex-account-share-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const profile = path.join(home, `.${engine}`)
  await mkdir(profile)
  const filename = engine === 'codex' ? 'auth.json' : '.credentials.json'
  const original = Buffer.from('synthetic private login; opaque credential bytes')
  await writeFile(path.join(profile, filename), original)
  await writeFile(path.join(profile, 'config.toml'), 'private executable settings must not travel')
  const archive = path.join(home, 'session.whxa')
  const operations = createAccountShareOperations({ app: { getPath: () => home }, dialog: {
    showSaveDialog: async () => ({ canceled: false, filePath: archive }),
    showOpenDialog: async () => ({ canceled: false, filePaths: [archive] }),
  } }, { home, env: {} })
  return { home, profile, filename, original, archive, operations, query: { engine, accountId: 'default', password: 'correct horse battery staple', humanConfirmed: true } }
}

for (const engine of ['codex', 'claude']) test(`${engine} export/import creates a private new profile without modifying existing accounts`, async (t) => {
  const f = await fixture(t, engine)
  const exported = await f.operations.exportSession(undefined, f.query)
  assert.equal(exported.cancelled, false)
  assert.equal(Object.hasOwn(exported, 'credential'), false)
  const bytes = await readFile(f.archive)
  assert.equal(bytes.includes(f.original), false)
  assert.equal((await stat(f.archive)).mode & 0o777, 0o600)
  const imported = await f.operations.importSession(undefined, f.query)
  assert.match(imported.accountId, /^account-[a-f0-9-]{36}$/)
  const destination = path.join(f.home, '.wharnex', engine, imported.accountId)
  assert.deepEqual(await readdir(destination), [f.filename])
  assert.deepEqual(await readFile(path.join(destination, f.filename)), f.original)
  assert.deepEqual(await readFile(path.join(f.profile, f.filename)), f.original)
  assert.equal((await stat(destination)).mode & 0o777, 0o700)
  assert.equal((await stat(path.join(destination, f.filename))).mode & 0o777, 0o600)
})

test('bad passwords, forged ids, missing human intent and symlinked source credentials cannot import or export a session', async (t) => {
  const f = await fixture(t, 'codex')
  await assert.rejects(f.operations.exportSession(undefined, { ...f.query, humanConfirmed: false }), /ação humana/)
  await assert.rejects(f.operations.exportSession(undefined, { ...f.query, accountId: '../../private' }), /inválida/)
  await f.operations.exportSession(undefined, f.query)
  await assert.rejects(f.operations.importSession(undefined, { ...f.query, password: 'incorrect password' }), /incorreta/)
  await assert.rejects(stat(path.join(f.home, '.wharnex')))
  await rm(path.join(f.profile, f.filename))
  await symlink(path.join(f.profile, 'config.toml'), path.join(f.profile, f.filename))
  await assert.rejects(f.operations.exportSession(undefined, f.query), /sessão guardada/)
})

test('native account-session IPC checks the trusted sender before any secret operation', async () => {
  const handlers = new Map()
  registerAccountShareIPC({ ipcMain: { handle: (name, operation) => handlers.set(name, operation) }, trustedSender: () => { throw new Error('untrusted') } })
  for (const operation of handlers.values()) await assert.rejects(operation({}, {}), /untrusted/)
})
test('permanent credential exports reject temporary delegation limits instead of pretending to enforce them', async (t) => {
  const f = await fixture(t, 'codex')
  await assert.rejects(f.operations.exportSession(undefined, { ...f.query, kind: 'temporary', expiresAt: '2030-01-01T00:00:00Z', maxTokens: 1000 }), /temporária/)
})
