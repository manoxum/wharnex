import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
const execFileAsync = promisify(execFile)
const script = fileURLToPath(new URL('./location.sh', import.meta.url))
function fixture(t) {
  const base = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'wharnex-state-')))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const home = path.join(base, 'home'), project = path.join(base, 'project')
  mkdirSync(home); mkdirSync(project)
  const run = (mode) => execFileSync('sh', [script, project, mode], { encoding: 'utf8', env: { ...process.env, HOME: home, WHARNEX_DEFER_PROJECT_STATE_MIGRATION: '0' } }).trim()
  return { home, project, run }
}
test('a fresh lifecycle lookup initializes owned state rather than an unowned directory', (t) => {
  const { home, project, run } = fixture(t)
  const state = run('--existing')
  assert.equal(state, path.join(home, '.wharnex/project'))
  assert.equal(readFileSync(path.join(state, '.wharnex-project'), 'utf8'), project)
  assert.equal(run('--locate'), state)
  assert.equal(existsSync(path.join(project, '.harness')), false)
})
test('shutdown lookup preserves legacy state so an old running install can be stopped first', (t) => {
  const { home, project, run } = fixture(t)
  const legacy = path.join(project, '.harness')
  mkdirSync(legacy)
  assert.equal(run('--existing'), legacy)
  assert.equal(existsSync(path.join(home, '.wharnex/project')), false)
})

test('rejects line breaks before canonicalization can address a different sibling project', (t) => {
  const { project, run } = fixture(t)
  const legacy = path.join(project, '.harness')
  mkdirSync(legacy)
  writeFileSync(path.join(legacy, 'retained'), 'history')
  const selected = `${project}\n`
  mkdirSync(selected)
  assert.throws(() => execFileSync('sh', [script, selected], { encoding: 'utf8', stdio: 'pipe' }), /line breaks/)
  assert.equal(readFileSync(path.join(legacy, 'retained'), 'utf8'), 'history')
  assert.equal(run('--existing'), legacy)
})

test('an occupied global account directory gets a separate project state without being claimed', (t) => {
  const { home, project, run } = fixture(t)
  const occupied = path.join(home, '.wharnex', path.basename(project))
  mkdirSync(occupied, { recursive: true })
  writeFileSync(path.join(occupied, 'retained'), 'account state')
  const state = run('--existing')
  assert.notEqual(state, occupied)
  assert.match(state, /project-[a-f0-9]{16}$/)
  assert.equal(readFileSync(path.join(occupied, 'retained'), 'utf8'), 'account state')
  assert.equal(existsSync(path.join(occupied, '.wharnex-project')), false)
})

// Parallel make targets resolve the state root at once; a lock released by an
// exiting `$(...)` subshell made one of them fail with an rmdir error.
test('concurrent runtime lookups never release each other\'s migration lock', async (t) => {
  const { home, project } = fixture(t)
  const lookup = () => execFileAsync('sh', [script, project, '--runtime'], { encoding: 'utf8', env: { ...process.env, HOME: home, WHARNEX_DEFER_PROJECT_STATE_MIGRATION: '0' } })
  for (let round = 0; round < 6; round += 1) {
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => lookup()))
    const failures = results.filter((result) => result.status === 'rejected').map((result) => String(result.reason.stderr))
    assert.deepEqual(failures, [])
  }
})

test('another tool\'s logs and locks in .harness leave the owned external state authoritative', (t) => {
  const { project, run } = fixture(t)
  const state = run('--runtime')
  const legacy = path.join(project, '.harness')
  mkdirSync(path.join(legacy, 'logs'), { recursive: true }); mkdirSync(path.join(legacy, 'run'))
  writeFileSync(path.join(legacy, 'run/launcher.lock'), '')
  for (const mode of ['--existing', '--locate', '--runtime', '']) assert.equal(run(mode), state)
  assert.equal(existsSync(path.join(legacy, 'run/launcher.lock')), true)
})

test('durable or live legacy state beside external state still requires reconciliation', (t) => {
  for (const name of ['terminal/history', 'env', 'run/electron.pid']) {
    const { project, run } = fixture(t)
    run('--runtime')
    const file = path.join(project, '.harness', name)
    mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, '1')
    for (const mode of ['--locate', '--runtime']) assert.throws(() => run(mode), /Both legacy and external/)
    assert.equal(readFileSync(file, 'utf8'), '1')
  }
})
