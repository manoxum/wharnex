import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readStartupPreferences, startupAppearance, startupThemeTokens } from './index.mjs'

test('startup reads saved preferences before the backend exists and respects an explicit state path', () => {
  const root = mkdtempSync(join(tmpdir(), 'wharnex-startup-theme-'))
  try {
    mkdirSync(join(root, '.harness/state'), { recursive: true })
    writeFileSync(join(root, '.harness/state/ui-preferences.json'), JSON.stringify({ theme: 'jetbrains-darcula', accent: 'violet' }))
    assert.equal(readStartupPreferences({ root, environment: {}, home: root }).accent, 'violet')
    mkdirSync(join(root, 'custom'))
    writeFileSync(join(root, 'custom/ui-preferences.json'), JSON.stringify({ theme: 'vscode-light', accent: 'cyan' }))
    assert.equal(readStartupPreferences({ root, environment: { HARNESS_STATE_FILE: join(root, 'custom/sessions.json') } }).theme, 'vscode-light')
    writeFileSync(join(root, 'custom/ui-preferences.json'), '[')
    assert.equal(readStartupPreferences({ root, environment: {}, stateDirectory: join(root, 'custom') }).theme, 'jetbrains-darcula')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('startup bounds preference documents and does not interpolate arbitrary preference strings', () => {
  const root = mkdtempSync(join(tmpdir(), 'wharnex-startup-theme-'))
  try {
    writeFileSync(join(root, 'ui-preferences.json'), ' '.repeat(65537))
    assert.deepEqual(readStartupPreferences({ stateDirectory: root, environment: {}, home: root }), {})
    const appearance = startupAppearance({ preferences: { theme: '"><script>bad</script>', accent: 'red;bad' }, systemAccent: '#123456;bad', tokens: '' })
    assert.match(appearance.attributes, /data-ui-theme="original"/)
    assert.ok(!JSON.stringify(appearance).includes('<script>'))
    assert.ok(!appearance.css.includes(';bad'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('packaged startup uses the same theme tokens without frontend source or a running build', () => {
  const root = mkdtempSync(join(tmpdir(), 'wharnex-startup-tokens-'))
  try {
    const tokens = startupThemeTokens()
    assert.ok(tokens.includes('--theme-accent-blue'))
    assert.ok(tokens.includes(':is('))
    const bundled = join(root, 'theme-tokens.css')
    writeFileSync(bundled, tokens)
    assert.equal(startupThemeTokens({ directory: '/nonexistent', bundled }), tokens)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
