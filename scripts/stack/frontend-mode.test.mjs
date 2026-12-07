import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const helper = fileURLToPath(new URL('./frontend-mode.sh', import.meta.url))

test('checkout development mode is opt-in and an exported setting takes precedence', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-frontend-mode-'))
  t.after(() => rmSync(directory, { recursive: true }))
  const dotenv = join(directory, '.env')
  const environment = { ...process.env }
  delete environment.VITE_WHARNEX_DEVELOPMENT_MODE

  const read = (override) => {
    const env = override === undefined ? environment : { ...environment, VITE_WHARNEX_DEVELOPMENT_MODE: override }
    const result = spawnSync('sh', ['-c', '. "$1"; frontend_diagnostics_mode "$2"', 'mode', helper, dotenv], { env, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim()
  }

  assert.equal(read(), 'false')
  writeFileSync(dotenv, 'VITE_WHARNEX_DEVELOPMENT_MODE="true" # development\n')
  assert.equal(read(), 'true')
  assert.equal(read('false'), 'false')
  writeFileSync(dotenv, 'VITE_WHARNEX_DEVELOPMENT_MODE=$(printf true)\n')
  assert.equal(read(), 'false')
})
