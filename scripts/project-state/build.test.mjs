import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

test('make build stages successfully while the old terminal service remains alive', (t) => {
  const temporary = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'wharnex-live-build-')))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const root = path.join(temporary, 'project'), home = path.join(temporary, 'home')
  mkdirSync(path.join(root, 'scripts'), { recursive: true }); mkdirSync(home)
  cpSync(fileURLToPath(new URL('./', import.meta.url)), path.join(root, 'scripts/project-state'), { recursive: true })
  copyFileSync(new URL('../build-lock.sh', import.meta.url), path.join(root, 'scripts/build-lock.sh'))
  mkdirSync(path.join(root, 'scripts/build'), { recursive: true })
  copyFileSync(new URL('../build/finish.sh', import.meta.url), path.join(root, 'scripts/build/finish.sh'))
  writeFileSync(path.join(root, 'scripts/stack.sh'), '#!/bin/sh\nprintf activated > "$WHARNESS_ROOT/activated"\n', { mode: 0o755 })
  writeFileSync(path.join(root, 'scripts/source-fingerprint.sh'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
  const makefile = readFileSync(new URL('../../Makefile', import.meta.url), 'utf8')
  writeFileSync(path.join(root, 'Makefile'), `${makefile}\n\nbuild-stage-unlocked:\n\t@"$(ROOT_DIR)/scripts/project-state/location.sh" "$(ROOT_DIR)" > "$(ROOT_DIR)/staged"\nup-link-host-install runner-deps build-runner storage-prune storage-reclaim desk-build-all:\n\t@true\n`)
  const legacy = path.join(root, '.harness')
  mkdirSync(path.join(legacy, 'state'), { recursive: true })
  writeFileSync(path.join(legacy, 'state/terminald.pid'), String(process.pid))
  writeFileSync(path.join(legacy, 'retained'), 'live terminal state')
  const result = spawnSync('make', ['--no-print-directory', 'build'], {
    cwd: root, encoding: 'utf8', timeout: 10_000,
    env: { ...process.env, HOME: home, WHARNESS_ROOT: root, WHARNEX_DEFER_PROJECT_STATE_MIGRATION: '0' },
  })
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /build staged; activation and state migration wait/)
  assert.equal(existsSync(path.join(root, 'activated')), false)
  assert.equal(readFileSync(path.join(root, 'staged'), 'utf8').trim(), legacy)
  assert.equal(readFileSync(path.join(legacy, 'retained'), 'utf8'), 'live terminal state')
  assert.equal(readFileSync(path.join(legacy, 'state/terminald.pid'), 'utf8'), String(process.pid))
  assert.equal(existsSync(path.join(home, '.wharnex/project')), false)
  unlinkSync(path.join(legacy, 'state/terminald.pid'))
  const resumed = spawnSync('make', ['--no-print-directory', 'build'], {
    cwd: root, encoding: 'utf8', timeout: 10_000,
    env: { ...process.env, HOME: home, WHARNESS_ROOT: root, WHARNEX_DEFER_PROJECT_STATE_MIGRATION: '0' },
  })
  assert.equal(resumed.status, 0, resumed.stdout + resumed.stderr)
  const external = path.join(home, '.wharnex/project')
  assert.equal(readFileSync(path.join(root, 'staged'), 'utf8').trim(), external)
  assert.equal(readFileSync(path.join(external, 'retained'), 'utf8'), 'live terminal state')
  assert.equal(existsSync(legacy), false)
  assert.equal(readFileSync(path.join(root, 'activated'), 'utf8'), 'activated')
})
