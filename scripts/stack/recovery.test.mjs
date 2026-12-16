import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const recoveryScript = fileURLToPath(new URL('./recovery.sh', import.meta.url))

function recover(t, { missingContainers = false, sqlite = false } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-recovery-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const envFile = join(directory, 'stack.env')
  writeFileSync(envFile, '')
  return spawnSync('sh', ['-ec', `
    . "$1"
    STACK_ENV=$2
    storage_durable_services() { if [ "$SQLITE" = 1 ]; then echo minio; else echo "database minio"; fi; }
    compose() { printf 'compose %s\\n' "$*"; [ "$1" = start ] && [ "$MISSING" = 0 ]; }
    ensure_terminal_service() { echo 'terminal'; }
    wait_service() { printf 'wait %s\\n' "$1"; }
    ensure_previous_stack
  `, 'recovery', recoveryScript, envFile], {
    encoding: 'utf8',
    env: { ...process.env, MISSING: missingContainers ? '1' : '0', SQLITE: sqlite ? '1' : '0' },
  })
}

test('recovery starts the existing containers and verifies their health without reconciling images', t => {
  const result = recover(t)
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(result.stdout.trim().split('\n'), [
    'compose start database minio tunnel backend frontend webapp gateway',
    'terminal', 'wait database', 'wait minio', 'wait tunnel', 'wait backend',
    'wait frontend', 'wait webapp', 'wait gateway',
  ])
})

test('recovery reports missing containers without starting a replacement build', t => {
  const result = recover(t, { missingContainers: true })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Could not start the existing Wharnex containers/)
  assert.equal(result.stdout.trim(), 'compose start database minio tunnel backend frontend webapp gateway')
})

test('direct make start selects the existing stack with a stale build while offline', t => {
  const root = mkdtempSync(join(tmpdir(), 'wharnex-offline-start-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(`${root}-home`)
  t.after(() => rmSync(`${root}-home`, { recursive: true, force: true }))
  const scripts = join(root, 'scripts')
  const electron = join(root, 'services/desktop/node_modules/.bin')
  mkdirSync(join(scripts, 'project-state'), { recursive: true })
  for (const file of ['location.sh', 'environment.sh', 'readiness.sh']) copyFileSync(new URL(`../project-state/${file}`, import.meta.url), join(scripts, `project-state/${file}`))
  mkdirSync(join(scripts, 'stack'), { recursive: true })
  mkdirSync(join(scripts, 'launcher'), { recursive: true })
  copyFileSync(new URL('../launcher/startup.sh', import.meta.url), join(scripts, 'launcher/startup.sh'))
  mkdirSync(electron, { recursive: true })
  mkdirSync(join(root, '.harness'))
  copyFileSync(new URL('../start.sh', import.meta.url), join(scripts, 'start.sh'))
  copyFileSync(new URL('./connectivity.sh', import.meta.url), join(scripts, 'stack/connectivity.sh'))
  writeFileSync(join(scripts, 'desktop-profile.sh'), '')
  writeFileSync(join(scripts, 'splash-lib.sh'), 'wharnex_splash_run() { "$@"; }\n')
  writeFileSync(join(root, '.harness/build-success'), '')
  writeFileSync(join(electron, 'electron'), '', { mode: 0o755 })
  for (const name of ['orphan-recovery', 'electron-runtime', 'source-fingerprint', 'stack']) {
    const body = {
      'source-fingerprint': 'exit 1',
      stack: 'printf "stack %s\\n" "$1"; exit 23',
    }[name] ?? 'exit 0'
    writeFileSync(join(scripts, `${name}.sh`), `#!/bin/sh\n${body}\n`, { mode: 0o755 })
  }

  const result = spawnSync('sh', [join(scripts, 'start.sh')], {
    env: { ...process.env, HOME: `${root}-home`, WHARNESS_ROOT: root, WHARNESS_LAUNCHER_SPLASH_ACTIVE: '1', WHARNEX_OFFLINE: '1', WHARNEX_BOOT_PREVIOUS: '0' },
    encoding: 'utf8',
  })
  assert.equal(result.status, 23, result.stderr)
  assert.match(result.stdout, /Sem acesso à rede/)
  assert.match(result.stdout, /^stack ensure-previous$/m)
})

test('SQLite recovery starts the existing stack without starting a legacy PostgreSQL container', t => {
 const result=recover(t,{sqlite:true})
 assert.equal(result.status,0,result.stderr)
 assert.deepEqual(result.stdout.trim().split('\n'),[
  'compose start minio tunnel backend frontend webapp gateway',
  'terminal','wait minio','wait tunnel','wait backend','wait frontend','wait webapp','wait gateway',
 ])
})
