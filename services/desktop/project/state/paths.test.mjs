import test from 'node:test'
import assert from 'node:assert/strict'
import { rebaseRuntimePath } from './location.mjs'

test('rebases only this project legacy runtime and preserves custom profile locations', () => {
  assert.equal(rebaseRuntimePath('/project', '/home/user/.wharnex/project', '/project/.harness/desktop-main'), '/home/user/.wharnex/project/desktop-main')
  assert.equal(rebaseRuntimePath('/project', '/home/user/.wharnex/project', '/custom/profile'), '/custom/profile')
  assert.equal(rebaseRuntimePath('/project', '/home/user/.wharnex/project', '/project/.harness-other/profile'), '/project/.harness-other/profile')
})
