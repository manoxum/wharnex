import assert from 'node:assert/strict'
import test from 'node:test'
import { requestLastDesktopWindowClose } from './last-window.mjs'
test('only the last regular window reaches the close confirmation coordinator', () => {
  const first = { window: { isDestroyed: () => false } }, second = { window: { isDestroyed: () => false } }
  const windows = new Map([['a', first], ['b', second]])
  let requests = 0
  const coordinator = { request: () => { requests++; return true } }
  assert.equal(requestLastDesktopWindowClose(windows, first, coordinator, {}), false)
  assert.equal(requests, 0)
  windows.delete('b')
  assert.equal(requestLastDesktopWindowClose(windows, first, coordinator, {}), true)
  assert.equal(requests, 1)
  first.transientSurface = true
  assert.equal(requestLastDesktopWindowClose(windows, first, coordinator, {}), false)
  assert.equal(requests, 1)
})
