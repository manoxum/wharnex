import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { prepareUpLink, upLinkTarget } from './up-whx-link.mjs'

test('preflight and Desktop launch share the dedicated pasta executable, including paths with spaces', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'wharnex pasta-'))
  try {
    for (const tool of ['pasta', 'ip', 'mount', 'unshare']) {
      writeFileSync(path.join(dir, tool), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
    }
    const pastaPath = path.join(dir, 'dedicated pasta')
    writeFileSync(pastaPath, '#!/bin/sh\nexit 0\n', { mode: 0o755 })
    const env = { PATH: dir, WHARNESS_API_URL: 'http://127.0.0.1:6969' }
    const options = { runtimeDir: dir, platform: 'linux', pastaPath, unsharePath: path.join(dir, 'unshare') }
    let observed
    const plan = prepareUpLink(env, { ...options, preflight: (candidate) => { observed = candidate.pastaCommand } })
    assert.equal(observed, pastaPath)
    const launch = upLinkTarget(plan, '/opt/electron', ['.'])
    assert.equal(launch.args[launch.args.indexOf('/opt/electron') - 1], pastaPath)
    chmodSync(pastaPath, 0o600)
    assert.throws(() => prepareUpLink(env, { ...options, preflight: () => assert.fail('must not probe a fallback') }), /pasta helper is not executable/)
    chmodSync(pastaPath, 0o755)
    assert.throws(() => prepareUpLink(env, { ...options, preflight: (candidate) => {
      assert.equal(candidate.pastaCommand, pastaPath)
      throw new Error('dedicated helper denied')
    } }), /dedicated helper denied/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
