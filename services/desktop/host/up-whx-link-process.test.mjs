import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { upLinkCommand } from './up-whx-link.mjs'

test('a crashed pasta is reported immediately instead of a route timeout', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'wharnex-link-exit-'))
  const tool = (name, script) => {
    const file = path.join(dir, name)
    writeFileSync(file, `#!/bin/sh\n${script}\n`, { mode: 0o755 })
    return file
  }
  try {
    const helper = tool('unshare', 'exec /bin/sleep 3')
    tool('readlink', 'case "$1" in /proc/self/ns/net) echo host;; *) echo isolated;; esac')
    const pasta = tool('pasta', 'exit 139')
    const launch = upLinkCommand({ command: 'true', uid: 1000, gid: 1000, ports: [6969], resolvPath: '/unused', unshareCommand: helper, pastaCommand: pasta })
    const result = spawnSync(launch.command, launch.args, { env: { PATH: `${dir}:/usr/bin:/bin` }, encoding: 'utf8', timeout: 1500 })
    assert.equal(result.error, undefined, 'startup must notice the dead helper before the route timeout')
    assert.equal(result.status, 94)
    assert.match(result.stderr, /pasta exited before namespace startup completed: exit 139/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
