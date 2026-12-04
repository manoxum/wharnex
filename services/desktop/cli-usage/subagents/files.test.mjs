import test from 'node:test'
import assert from 'node:assert/strict'
import { appendFile, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { records } from './files.mjs'

test('an unchanged transcript reuses its parse; an append, rewrite or replacement is read again', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'whx-records-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'session.jsonl')
  await writeFile(file, '{"n":1}\n{"n":2}\n')
  const first = await records(file)
  assert.deepEqual(first.rows, [{ n: 1 }, { n: 2 }])
  assert.equal(await records(file), first, 'same identity, size and mtime')

  await appendFile(file, '{"n":3}\n')
  assert.deepEqual((await records(file)).rows.map((row) => row.n), [1, 2, 3])

  await writeFile(file, '{"n":7}\n{"n":8}\n{"n":9}\n')
  await utimes(file, new Date(), new Date(Date.now() + 5000))
  assert.deepEqual((await records(file)).rows.map((row) => row.n), [7, 8, 9], 'same size, new mtime')

  const replacement = path.join(directory, 'next.jsonl')
  await writeFile(replacement, '{"n":4}\n{"n":5}\n{"n":6}\n')
  const { rename, stat } = await import('node:fs/promises')
  const before = await stat(file)
  await utimes(replacement, before.atime, before.mtime)
  await rename(replacement, file)
  assert.deepEqual((await records(file)).rows.map((row) => row.n), [4, 5, 6], 'same size and mtime, new inode')
})
