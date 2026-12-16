import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function startupFixture(t, { blocker = 'rollback_failed', previous = true } = {}) {
  const temporary = mkdtempSync(join(tmpdir(), 'wharnex-startup-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const root = join(temporary, 'project'), home = join(temporary, 'home')
  const state = join(root, '.harness'), bin = join(temporary, 'bin'), trace = join(temporary, 'trace')
  for (const dir of [home, bin, join(state, 'state'), join(root, 'scripts/launcher'),
    join(root, 'scripts/stack'), join(root, 'services/desktop/node_modules/.bin')]) mkdirSync(dir, { recursive: true })
  const copy = name => cpSync(new URL(`../${name}`, import.meta.url), join(root, 'scripts', name), { recursive: true })
  for (const name of ['project-state', 'launcher.sh', 'start.sh', 'source-fingerprint.sh',
    'launcher/update.sh', 'launcher/startup.sh', 'stack/connectivity.sh']) copy(name)
  const write = (name, body) => writeFileSync(join(root, name), body, { mode: 0o755 })
  write('Makefile', 'fixture source\n')
  write('scripts/desktop-profile.sh', '')
  write('scripts/orphan-recovery.sh', '#!/bin/sh\nexit 0\n')
  write('scripts/electron-runtime.sh', '#!/bin/sh\nexit 0\n')
  write('scripts/stack.sh', '#!/bin/sh\nprintf "stack %s\\n" "$1" >>"$TRACE"\nexit 23\n')
  write('scripts/splash-lib.sh', `
wharnex_splash_open() { return 0; }
wharnex_splash_update() { printf '%s\\n' "$1" >>"$TRACE"; }
wharnex_splash_close() { :; }
wharnex_splash_show_failure() { :; }
wharnex_splash_run() { "$@"; }
`)
  if (previous) write('services/desktop/node_modules/.bin/electron', '#!/bin/sh\nexit 0\n')
  if (previous) writeFileSync(join(state, 'build-success'), '')
  writeFileSync(join(state, 'source-success.sha256'), 'previous fingerprint\n')
  if (blocker === 'terminal') writeFileSync(join(state, 'state/terminald.pid'), String(process.pid))
  else if (blocker) {
    mkdirSync(join(state, 'self-evolution'))
    writeFileSync(join(state, 'self-evolution/status'), `phase=${blocker}\n`)
  }
  writeFileSync(join(bin, 'make'), `#!/bin/sh
printf 'make %s previous=%s\\n' "$*" "\${WHARNEX_BOOT_PREVIOUS:-0}" >>"$TRACE"
if [ "$*" = build ] && [ "\${STAGE_ONLY:-0}" != 1 ]; then
  "$WHARNESS_ROOT/scripts/source-fingerprint.sh" write
fi
`, { mode: 0o755 })
  writeFileSync(trace, '')
  const run = (entry = 'launcher', extra = {}) => spawnSync('sh', [join(root, 'scripts', `${entry}.sh`)], {
    encoding: 'utf8', timeout: 10000,
    env: { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}`, TRACE: trace,
      WHARNESS_ROOT: root, WHARNEX_BOOT_PREVIOUS: '0', WHARNEX_DEFER_PROJECT_STATE_MIGRATION: '0',
      WHARNEX_OFFLINE: '0', WHARNESS_LAUNCHER_SPLASH_ACTIVE: '1',
      WHARNESS_SOURCE_FINGERPRINT_STAMP: '', ...extra },
  })
  return { root, state, home, run, trace: () => readFileSync(trace, 'utf8') }
}
