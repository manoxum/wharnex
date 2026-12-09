import { EventEmitter } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'
import { systemAccentColor, readSystemAccent, observeSystemAccent } from './system-accent.mjs'

test('allows Desktop startup when system preferences are unavailable', () => {
  assert.equal(systemAccentColor(undefined), undefined)
  const stop = observeSystemAccent(undefined, new Map())
  assert.doesNotThrow(stop)
})

test('bounds native accent metadata and publishes changes only to live windows', async () => {
  const preferences = new EventEmitter()
  preferences.getAccentColor = () => 'ee7733ff'
  assert.equal(systemAccentColor(preferences), '#ee7733')
  const sent = []
  const window = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (...args) => sent.push(args) } }
  const stop = observeSystemAccent(preferences, new Map([['live', { window }], ['closed', { window: { isDestroyed: () => true } }]]), { platform: 'win32' })
  preferences.emit('accent-color-changed')
  await new Promise(setImmediate)
  assert.deepEqual(sent, [['wharnex:windows:system-accent', '#ee7733']])
  stop()
  preferences.emit('accent-color-changed')
  assert.equal(sent.length, 1)
  preferences.getAccentColor = () => 'invalid'
  assert.equal(systemAccentColor(preferences), undefined)
})

for (const platform of ['win32', 'linux', 'darwin']) {
  test(`${platform} refreshes accent on focus, appearance change and timer, then releases observers`, async () => {
    const preferences = new EventEmitter()
    let color = '113355ff'
    preferences.getAccentColor = () => color
    const app = new EventEmitter()
    const nativeTheme = new EventEmitter()
    let tick
    let cleared = false
    const timers = { setInterval: (callback, delay) => { tick = callback; assert.equal(delay, platform === 'darwin' ? 1_000 : 15_000); return 1 }, clearInterval: () => { cleared = true } }
    const sent = []
    const window = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (...args) => sent.push(args) } }
    const stop = observeSystemAccent(preferences, new Map([['live', { window }]]), { app, nativeTheme, timers, platform, monitorLinux: () => () => {}, read: () => readSystemAccent(preferences, { platform, linux: async () => undefined }) })
    app.emit('browser-window-focus')
    await new Promise(setImmediate)
    assert.equal(sent.at(-1)[1], '#113355')
    nativeTheme.emit('updated')
    await new Promise(setImmediate)
    assert.equal(sent.length, 1)
    color = 'ffaa22ff'
    nativeTheme.emit('updated')
    await new Promise(setImmediate)
    assert.equal(sent.at(-1)[1], '#ffaa22')
    color = '7766aaff'
    await tick()
    assert.equal(sent.at(-1)[1], '#7766aa')
    color = '00000000'
    await tick()
    assert.equal(sent.at(-1)[1], undefined)
    app.emit('will-quit')
    assert.equal(cleared, true)
    assert.equal(preferences.listenerCount('accent-color-changed'), 0)
    assert.equal(app.listenerCount('browser-window-focus'), 0)
    assert.equal(nativeTheme.listenerCount('updated'), 0)
    stop()
  })
}
