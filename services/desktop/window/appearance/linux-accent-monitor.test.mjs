import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { observeLinuxAccent } from './linux-accent-monitor.mjs'
import { observeSystemAccent } from './system-accent.mjs'

test('a Linux portal accent signal updates the window without waiting for focus or polling', async () => {
  const child = new EventEmitter()
  child.stdout = new PassThrough()
  let killed = false
  child.kill = () => { killed = true }
  let accent = '#e62d42'
  const sent = []
  const window = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (...args) => sent.push(args) } }
  const stop = observeSystemAccent(new EventEmitter(), new Map([['live', { window }]]), {
    platform: 'linux',
    read: async () => accent,
    monitorLinux: notify => observeLinuxAccent(notify, (file, args, options) => {
      assert.equal(file, 'gdbus')
      assert.deepEqual(args, ['monitor', '--session', '--dest', 'org.freedesktop.portal.Desktop',
        '--object-path', '/org/freedesktop/portal/desktop'])
      assert.equal(options.shell, undefined)
      return child
    }),
  })
  try {
    const prefix = '/org/freedesktop/portal/desktop: org.freedesktop.portal.Settings.SettingChanged '
    const event = `${prefix}('org.freedesktop.appearance', 'accent-color', <(0.0, 0.0, 0.0)>)\n`
    child.stdout.write(`${prefix}('org.freedesktop.appearance', 'color-scheme', <uint32 1>)\n`)
    child.stdout.write(`${event.trimEnd()}${'x'.repeat(1024)}\n`)
    child.stdout.write(event.slice(0, 70))
    await new Promise(setImmediate)
    assert.deepEqual(sent, [])
    child.stdout.write(event.slice(70))
    await new Promise(setImmediate)
    assert.deepEqual(sent, [['wharnex:windows:system-accent', '#e62d42']])
    accent = '#338855'
    child.stdout.write(event)
    await new Promise(setImmediate)
    assert.deepEqual(sent.at(-1), ['wharnex:windows:system-accent', '#338855'])
  } finally {
    stop()
  }
  assert.equal(killed, true)
})
