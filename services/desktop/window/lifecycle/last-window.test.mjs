import assert from 'node:assert/strict'
import test from 'node:test'
import { isLastDesktopWindow } from './last-window.mjs'

const regular = (extra = {}) => ({ transientSurface: false, window: { isDestroyed: () => false }, ...extra })

test('a single regular window is the last one', () => {
  const only = regular()
  assert.equal(isLastDesktopWindow(new Map([['a', only]]), only), true)
})

test('another regular window means this one may close without confirmation', () => {
  const first = regular(), second = regular()
  assert.equal(isLastDesktopWindow(new Map([['a', first], ['b', second]]), first), false)
})

test('transient surfaces and destroyed windows do not count as remaining windows', () => {
  const closing = regular()
  const monitor = regular({ transientSurface: true })
  const gone = regular({ window: { isDestroyed: () => true } })
  assert.equal(isLastDesktopWindow(new Map([['a', closing], ['m', monitor], ['g', gone]]), closing), true)
})
