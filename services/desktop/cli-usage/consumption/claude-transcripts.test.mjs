import assert from 'node:assert/strict'
import { appendFile, mkdir, mkdtemp, rename, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { readClaudeUsage } from '../claude-usage.mjs'
import { createClaudeTranscripts } from './claude-transcripts.mjs'

const row = (id, tokens, extra = {}) => JSON.stringify({ timestamp: '2026-12-01T18:00:00Z', message: { id, usage: { output_tokens: tokens } }, ...extra })
const setup = async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'whx-transcripts-'))
  const file = path.join(directory, 's.jsonl')
  const transcripts = createClaudeTranscripts()
  const read = async () => (await transcripts.messages(file, await stat(file))).map(({ id, tokens }) => [id, tokens])
  return { directory, file, transcripts, read }
}

test('appended records are added to the known ones and an unchanged file is not read again', async () => {
  const { file, transcripts, read } = await setup()
  await writeFile(file, `${row('a', 1)}\n{"type":"user"}\n${row('a', 1)}\n`)
  assert.deepEqual(await read(), [['a', 1]])
  const info = await stat(file)
  assert.equal(await transcripts.messages(file, info), await transcripts.messages(file, info))
  await appendFile(file, `${row('a', 1)}\n${row('b', 2)}\n`)
  assert.deepEqual(await read(), [['a', 1], ['b', 2]])
})

test('a half-written record counts exactly once, when it is whole', async () => {
  const { file, read } = await setup()
  const line = row('b', 2)
  await writeFile(file, `${row('a', 1)}\n${line.slice(0, -4)}`)
  assert.deepEqual(await read(), [['a', 1]])
  await appendFile(file, line.slice(-4))
  assert.deepEqual(await read(), [['a', 1], ['b', 2]])
  await appendFile(file, `\n${row('c', 3)}\n`)
  assert.deepEqual(await read(), [['a', 1], ['b', 2], ['c', 3]])
})

test('records longer than a read chunk and multi-byte text are kept whole', async () => {
  const { file, read } = await setup()
  await writeFile(file, `${row('a', 1, { text: 'ção'.repeat(700_000) })}\n${row('b', 2)}\n`)
  assert.deepEqual(await read(), [['a', 1], ['b', 2]])
})

test('a replaced, shortened or rewritten transcript is read from the start', async () => {
  const { directory, file, read } = await setup()
  await writeFile(file, `${row('a', 1)}\n${row('b', 2)}\n`); await read()
  await writeFile(file, `${row('c', 3)}\n`)
  assert.deepEqual(await read(), [['c', 3]])
  await writeFile(file, `${row('d', 4)}\n${row('e', 5)}\n`)
  assert.deepEqual(await read(), [['d', 4], ['e', 5]])
  const other = path.join(directory, 'other'); await writeFile(other, `${row('f', 6)}\n${row('g', 7)}\n${row('h', 8)}\n`)
  await rename(other, file)
  assert.deepEqual(await read(), [['f', 6], ['g', 7], ['h', 8]])
})

test('usage follows appends and counts a message copied to another session once', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'whx-usage-')), now = Date.parse('2026-12-01T20:00:00Z')
  const directory = path.join(home, 'projects', '-p'); await mkdir(directory, { recursive: true })
  const transcripts = createClaudeTranscripts()
  const total = async () => (await readClaudeUsage(home, { now, transcripts })).last5h
  await writeFile(path.join(directory, 'one.jsonl'), `${row('a', 1)}\n`)
  assert.equal(await total(), 1)
  await writeFile(path.join(directory, 'two.jsonl'), `${row('a', 1)}\n${row('b', 2)}\n`)
  assert.equal(await total(), 3)
  await appendFile(path.join(directory, 'one.jsonl'), `${row('c', 4)}\n`)
  assert.equal(await total(), 7)
})
