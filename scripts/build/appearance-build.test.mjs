import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { execFileSync } from 'node:child_process'

const root = resolve(import.meta.dirname, '../..')
test('changing shared appearance invalidates frontend and Desktop fingerprints', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'wharnex-appearance-cache-'))
  try {
    for (const directory of ['services/frontend', 'services/desktop', 'services/shared/appearance']) mkdirSync(join(fixture, directory), { recursive: true })
    const shared = join(fixture, 'services/shared/appearance/index.mjs')
    writeFileSync(shared, 'export const color = 1;')
    const fingerprint = component => execFileSync('sh', ['-c', '. "$1"; ROOT="$2"; hash_stream() { sha256sum; }; ' + component + '_fingerprint', 'test', join(root, 'scripts/build/fingerprints.sh'), fixture], { encoding: 'utf8' }).trim()
    const before = { frontend: fingerprint('frontend'), desktop: fingerprint('desktop') }
    writeFileSync(shared, 'export const color = 2;')
    assert.notEqual(fingerprint('frontend'), before.frontend)
    assert.notEqual(fingerprint('desktop'), before.desktop)
  } finally { rmSync(fixture, { recursive: true, force: true }) }
})
