import test from 'node:test'
import assert from 'node:assert/strict'
import { portalAccentColor, readLinuxAccent } from './linux-accent.mjs'
import { readSystemAccent } from './system-accent.mjs'

test('decodes only bounded valid portal RGB triples', () => {
  assert.equal(portalAccentColor('(<<(0.20784313976764679, 0.51764708757400513, 0.89411765336990356)>>,)'), '#3584e4')
  assert.equal(portalAccentColor('(<(1.0, 0.0, 0.5)>,)'), '#ff0080')
  for (const value of ['bad', '(<<(1.1, 0, 0)>>,)', '(<<(-0.1, 0, 0)>>,)', '(<<(NaN, 0, 0)>>,)', '(<<(0, 0, 0)>>,); command', 'x'.repeat(1025)]) {
    assert.equal(portalAccentColor(value), undefined)
  }
})

test('Linux fallback invokes one fixed bounded read-only portal query and tolerates missing tools', async () => {
  const value = await readLinuxAccent((file, args, options, done) => {
    assert.equal(file, 'gdbus')
    assert.equal(args.at(-1), 'accent-color')
    assert.equal(args.at(-2), 'org.freedesktop.appearance')
    assert.equal(options.timeout, 1500)
    assert.equal(options.maxBuffer, 4096)
    assert.equal(options.shell, undefined)
    done(null, '(<<(0.0, 1.0, 0.0)>>,)')
  })
  assert.equal(value, '#00ff00')
  assert.equal(await readLinuxAccent((_file, _args, _options, done) => done(new Error('unavailable'))), undefined)
})

test('Linux prefers the portal and falls back to native metadata', async () => {
  let calls = 0
  const linux = async () => { calls++; return '#3584e4' }
  for (const platform of ['win32', 'darwin']) {
    assert.equal(await readSystemAccent({ getAccentColor: () => '112233ff' }, { platform, linux }), '#112233')
  }
  assert.equal(calls, 0)
  assert.equal(await readSystemAccent(undefined, { platform: 'win32', linux }), undefined)
  assert.equal(await readSystemAccent(undefined, { platform: 'darwin', linux }), undefined)
  assert.equal(await readSystemAccent(undefined, { platform: 'linux', linux }), '#3584e4')
  assert.equal(await readSystemAccent({ getAccentColor: () => '112233ff' }, { platform: 'linux', linux }), '#3584e4')
  assert.equal(await readSystemAccent({ getAccentColor: () => '112233ff' }, { platform: 'linux', linux: async () => undefined }), '#112233')
  assert.equal(calls, 2)
})
