import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, appendFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { readClaudeTitle } from './claude-title.mjs'
const ID = '123e4567-e89b-12d3-a456-426614174000'
test('finds generated Claude titles between large messages and follows later exact-session renames', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wharnex-title-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const file = path.join(root, `${ID}.jsonl`)
  const message = JSON.stringify({ type: 'assistant', message: { content: 'x'.repeat(350000) }, customTitle: 'not metadata' })
  await writeFile(file, [message, JSON.stringify({ type: 'ai-title', aiTitle: 'Título automático da conversa', sessionId: ID }), message].join('\n'))
  assert.equal(await readClaudeTitle(file, ID), 'Título automático da conversa')
  await appendFile(file, '\n'+JSON.stringify({ type: 'custom-title', customTitle: 'Nome atualizado', sessionId: ID }))
  assert.equal(await readClaudeTitle(file, ID), 'Nome atualizado')
  await appendFile(file, '\n'+JSON.stringify({ type: 'custom-title', customTitle: 'Other conversation', sessionId: 'foreign' }))
  assert.equal(await readClaudeTitle(file, ID), 'Nome atualizado')
})

test('resumes after the last complete row, across read chunks, oversized rows and a rewritten history', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wharnex-title-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const file = path.join(root, `${ID}.jsonl`)
  const row = (value) => JSON.stringify(value)
  const filler = row({ type: 'assistant', message: { content: 'y'.repeat(700000) }, summary: 'not metadata' })
  const huge = row({ type: 'custom-title', customTitle: 'z'.repeat(70000), sessionId: ID })
  await writeFile(file, `${filler}\n${row({ type: 'summary', summary: 'Resumo', sessionId: ID })}\n${filler}\n${huge}\n${filler}\n`)
  assert.equal(await readClaudeTitle(file, ID), 'Resumo')
  assert.equal(await readClaudeTitle(file, ID), 'Resumo')
  const title = row({ type: 'ai-title', aiTitle: 'Título   novo', sessionId: ID })
  await appendFile(file, title.slice(0, 20))
  assert.equal(await readClaudeTitle(file, ID), 'Resumo')
  await appendFile(file, `${title.slice(20)}\n${filler}`)
  assert.equal(await readClaudeTitle(file, ID), 'Título novo')
  await appendFile(file, `\n${row({ type: 'custom-title', customTitle: 'Sem fim de linha', sessionId: ID })}`)
  assert.equal(await readClaudeTitle(file, ID), 'Sem fim de linha')
  assert.equal(await readClaudeTitle(file, ID), 'Sem fim de linha')
  await writeFile(file, `${row({ type: 'ai-title', aiTitle: 'Histórico reescrito', sessionId: ID })}\n${filler}\n${filler}\n${filler}\n${filler}\n${filler}\n`)
  assert.equal(await readClaudeTitle(file, ID), 'Histórico reescrito')
  assert.equal(await readClaudeTitle(path.join(root, 'missing.jsonl'), ID), '')
})
