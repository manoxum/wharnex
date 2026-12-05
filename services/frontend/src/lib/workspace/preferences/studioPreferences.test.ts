import { activeMonacoTheme } from '../../editor/runtime/theme/monacoThemes'
import { activeTerminalTheme } from '../../../components/terminal/runtime/interactiveTerminalSupport'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyUIPreferences, resolveContentScheme, resolveTheme } from './uiPreferences'

afterEach(() => { vi.unstubAllGlobals(); document.documentElement.removeAttribute('style') })

describe('native Studio presentation', () => {
  it('follows OS dark for Original while explicit theme families stay fixed', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(resolveTheme('original')).toBe('dark')
    expect(resolveTheme('jetbrains-darcula')).toBe('dark')
    expect(resolveTheme('high-contrast')).toBe('dark')
    applyUIPreferences({ theme: 'original', accent: 'violet', scale: 1.25 })
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.dataset.uiAccent).toBe('violet')
    expect(document.documentElement.style.getPropertyValue('--ui-font-scale')).toBe('1.5')
  })

  it('follows the UI for coding surfaces without replacing an explicit content choice', () => {
    expect(resolveContentScheme('follow-ui', 'original')).toBe('light')
    applyUIPreferences({ theme: 'original', contentScheme: 'follow-ui' })
    expect(document.documentElement.dataset.contentScheme).toBe('light')
    expect(activeMonacoTheme()).toBe('wharnex-light')
    expect(activeTerminalTheme().background).toBe('#f7f8f4')
    applyUIPreferences({ theme: 'original', contentScheme: 'light' })
    expect(activeMonacoTheme()).toBe('wharnex-light')
    expect(activeTerminalTheme().background).toBe('#f7f8f4')
    expect(resolveContentScheme('light', 'original')).toBe('light')
    expect(resolveContentScheme('high-contrast', 'original')).toBe('high-contrast')
    expect(resolveContentScheme('follow-ui', 'vscode-light')).toBe('light')
  })
})
