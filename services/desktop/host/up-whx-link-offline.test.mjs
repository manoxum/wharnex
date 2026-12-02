import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { upLinkCommand } from './up-whx-link.mjs'

test('offline startup forwards local TCP without automatic UDP listeners or a host default route', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'wharnex-offline-'))
  const tool = (name, script) => {
    const file = path.join(dir, name)
    writeFileSync(file, `#!/bin/sh\n${script}\n`, { mode: 0o755 })
    return file
  }
  try {
    const helper = tool('unshare', 'case "$*" in *--map-root-user*) while [ "$1" != -- ]; do shift; done; shift; exec "$@";; *) while [ "$1" != -- ]; do shift; done; shift; exec "$@";; esac')
    tool('readlink', 'case "$1" in /proc/self/ns/net) echo host;; -f) echo "$2";; *) echo isolated;; esac')
    tool('mount', 'exit 0')
    tool('ip', '[ "$1 $2 $3" = "route show default" ] && [ -e "$FIXTURE/route" ] && echo "default via 192.0.2.1"; exit 0')
    const pasta = tool('pasta', 'printf "%s\\n" "$@" > "$FIXTURE/args"; case " $* " in *" --gateway 192.0.2.1 "*) touch "$FIXTURE/route";; esac; exec /bin/sleep 30')
    const launch = upLinkCommand({ command: 'touch', args: [path.join(dir, 'started')], uid: 1000, gid: 1000, ports: [6969], resolvPath: '/unused', unshareCommand: helper, pastaCommand: pasta })
    const result = spawnSync(launch.command, launch.args, { env: { PATH: `${dir}:/usr/bin:/bin`, FIXTURE: dir }, encoding: 'utf8', timeout: 8000 })
    assert.equal(result.error, undefined)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(existsSync(path.join(dir, 'started')), true)
    const args = readFileSync(path.join(dir, 'args'), 'utf8').split('\n')
    for (const flag of ['-t', '-u', '-U']) assert.equal(args[args.indexOf(flag) + 1], 'none')
    assert.equal(args[args.indexOf('-T') + 1], '6969')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
