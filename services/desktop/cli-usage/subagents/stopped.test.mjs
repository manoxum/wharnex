import assert from 'node:assert/strict'
import { appendFile, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { stoppedTasks } from './stopped.mjs'

const stop = (id, at) => JSON.stringify({ type: 'user', timestamp: at, toolUseResult: { message: `Successfully stopped task: ${id} (x)`, task_id: id, task_type: 'local_agent' } })
const filler = JSON.stringify({ type: 'assistant', timestamp: '2026-01-01T00:00:00Z', text: 'x'.repeat(2000) })

test('encontra os subagentes parados mesmo no meio de um histórico grande, e só lê o acrescentado depois', async () => {
  const file = path.join(await mkdtemp(path.join(tmpdir(), 'whx-stop-')), 's.jsonl')
  const middle = Array.from({ length: 3000 }, () => filler)
  await writeFile(file, [filler, stop('aaa1', '2026-01-01T10:00:00Z'), ...middle].join('\n') + '\n')
  const first = await stoppedTasks(file)
  assert.equal(first.get('aaa1'), '2026-01-01T10:00:00Z')
  await appendFile(file, stop('bbb2', '2026-01-01T11:00:00Z') + '\n')
  const second = await stoppedTasks(file)
  assert.deepEqual([...second.keys()].sort(), ['aaa1', 'bbb2'])
})

test('ignora linhas incompletas, outros tipos de tarefa e ficheiros que não existem', async () => {
  const file = path.join(await mkdtemp(path.join(tmpdir(), 'whx-stop-')), 's.jsonl')
  const shell = JSON.stringify({ type: 'user', toolUseResult: { message: 'Successfully stopped task: sh1 (npm)', task_id: 'sh1', task_type: 'local_bash' } })
  await writeFile(file, `${shell}\n${stop('ccc3', 't').slice(0, 60)}`)
  assert.equal((await stoppedTasks(file)).size, 0)
  assert.equal((await stoppedTasks(path.join(path.dirname(file), 'nope.jsonl'))).size, 0)
})
