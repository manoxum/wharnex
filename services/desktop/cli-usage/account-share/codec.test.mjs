import assert from 'node:assert/strict'
import test from 'node:test'
import { sealAccount, unsealAccount, MAX_CREDENTIAL_BYTES } from './codec.mjs'
const password = 'correct horse battery staple'

test('the encrypted account package round-trips opaque bytes without exposing them', async () => {
  const credential = Buffer.from('synthetic private session\x00not parsed as JSON')
  for (const engine of ['codex', 'claude']) {
    const archive = await sealAccount(engine, credential, password)
    assert.equal(archive.includes(credential), false)
    assert.equal(archive.includes(Buffer.from(password)), false)
    assert.deepEqual(await unsealAccount(archive, engine, password), credential)
    assert.notDeepEqual(archive, await sealAccount(engine, credential, password), 'every export has a fresh salt and nonce')
  }
})

test('wrong passwords, tampering and engine substitution fail authentication', async () => {
  const archive = await sealAccount('codex', Buffer.from('synthetic session'), password)
  await assert.rejects(unsealAccount(archive, 'codex', 'incorrect password'), /incorreta/)
  await assert.rejects(unsealAccount(archive, 'claude', password), /outro engine/)
  const record = JSON.parse(archive)
  record.tag = '0'.repeat(32)
  await assert.rejects(unsealAccount(Buffer.from(JSON.stringify(record)), 'codex', password), /alterado/)
  record.engine = 'claude'
  await assert.rejects(unsealAccount(Buffer.from(JSON.stringify(record)), 'claude', password), /alterado/)
})

test('strict shapes, size limits and minimum passwords fail before a package is accepted', async () => {
  await assert.rejects(sealAccount('codex', Buffer.from('a'), 'short'), /12 caracteres/)
  await assert.rejects(sealAccount('codex', Buffer.alloc(MAX_CREDENTIAL_BYTES + 1), password), /1 MiB/)
  const archive = await sealAccount('codex', Buffer.from('a'), password)
  const record = JSON.parse(archive)
  await assert.rejects(unsealAccount(Buffer.from(JSON.stringify({ ...record, config: 'executable settings are excluded' })), 'codex', password), /Formato/)
  await assert.rejects(unsealAccount(Buffer.from(JSON.stringify({ ...record, salt: [record.salt] })), 'codex', password), /Formato/)
})
