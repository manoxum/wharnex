import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { Writable } from 'node:stream'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { captureStartup } from './capture.mjs'

const root = fileURLToPath(new URL('../../../../', import.meta.url))
const discard = () => new Writable({ write(_chunk, _encoding, next) { next() } })

test('a nested startup journal gets its own capture even inside an active parent capture', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'wharnex-splash-owner-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const parent = path.join(directory, 'parent.jsonl')
  const child = path.join(directory, 'child.jsonl')
  const status = await captureStartup('sh', ['-c', `
    . "$ROOT/scripts/splash-lib.sh"
    WHARNEX_SPLASH_OUTPUT_FILE="$WHARNEX_TEST_CHILD_OUTPUT" wharnex_splash_run node -e 'console.log("stdout step"); console.error("stderr step"); process.exitCode=7'
  `], {
    file: parent,
    environment: { ...process.env, ROOT: root, WHARNEX_TEST_CHILD_OUTPUT: child, WHARNEX_SPLASH_OUTPUT_FILE: parent },
    stdout: discard(), stderr: discard(),
  })
  assert.equal(status, 7)
  for (const journal of [parent, child]) {
    const rows = (await readFile(journal, 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
    assert.deepEqual(rows.map((row) => row.stream).sort(), ['stderr', 'stdout'])
    assert.deepEqual(rows.map((row) => row.text).sort(), ['stderr step', 'stdout step'])
  }
})
