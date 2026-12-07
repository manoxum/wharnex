import { EventEmitter } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'
import { systemAccentColor, observeSystemAccent } from './system-accent.mjs'

test('allows Desktop startup when system preferences are unavailable', () => {
  assert.equal(systemAccentColor(undefined), undefined)
  const stop = observeSystemAccent(undefined, new Map())
  assert.doesNotThrow(stop)
})

test('bounds native accent metadata and publishes changes only to live windows', () => {
  const preferences = new EventEmitter()
  preferences.getAccentColor = () => 'ee7733ff'
  assert.equal(systemAccentColor(preferences), '#ee7733')
  const sent = []
  const window = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (...args) => sent.push(args) } }
  const stop = observeSystemAccent(preferences, new Map([['live', { window }], ['closed', { window: { isDestroyed: () => true } }]]))
  preferences.emit('accent-color-changed')
  assert.deepEqual(sent, [['wharnex:windows:system-accent', '#ee7733']])
  stop()
  preferences.emit('accent-color-changed')
  assert.equal(sent.length, 1)
  preferences.getAccentColor = () => 'invalid'
  assert.equal(systemAccentColor(preferences), undefined)
})
