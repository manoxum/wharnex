import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./environment.sh', import.meta.url))
test('rebases legacy profile overrides without changing a custom external profile', () => {
  const source = 'ROOT=$1; WHARNEX_PROJECT_STATE=$2; WHARNESS_DESKTOP_USER_DATA_DIR=$3; . "$4"; printf "%s" "$WHARNESS_DESKTOP_USER_DATA_DIR"'
  const resolve = (profile) => execFileSync('sh', ['-c', source, 'profile', '/project', '/home/user/.wharnex/project', profile, script], { encoding: 'utf8' })
  assert.equal(resolve('/project/.harness/desktop-main'), '/home/user/.wharnex/project/desktop-main')
  assert.equal(resolve('/custom/profile'), '/custom/profile')
  assert.equal(resolve('/project/.harness-other/profile'), '/project/.harness-other/profile')
})
