import { afterEach, expect, it, vi } from 'vitest'
import { workbenchPalette } from './workbenchPalette'
import { activeMonacoTheme, configureMonacoThemes } from '../../editor/runtime/theme/monacoThemes'
import { activeTerminalTheme } from '../../../components/terminal/runtime/interactiveTerminalSupport'
afterEach(() => { document.documentElement.removeAttribute('style'); document.documentElement.removeAttribute('data-content-scheme-preference'); document.documentElement.removeAttribute('data-content-scheme'); document.documentElement.removeAttribute('data-ui-theme') })
it('passes the same preset surfaces and accent to terminal rendering', () => {
  const root = document.documentElement; root.dataset.contentSchemePreference = 'follow-ui'; root.dataset.contentScheme = 'light'
  for (const [key, value] of Object.entries({ bg: '#ffffff', text: '#202020', surface: '#f4f4f4', accent: '#087f75' })) root.style.setProperty(`--theme-${key}`, value)
  expect(workbenchPalette()?.accent).toBe('#087f75')
  expect(activeTerminalTheme()).toMatchObject({ background: '#ffffff', foreground: '#202020', cursor: '#087f75' })
  root.style.setProperty('--theme-accent', '#8b5cf6'); expect(activeTerminalTheme().cursor).toBe('#8b5cf6')
})
it('lets Original follow light and dark rather than forcing a dark editor', () => {
  const root = document.documentElement; root.dataset.uiTheme = 'original'; root.dataset.contentSchemePreference = 'follow-ui'; root.dataset.contentScheme = 'light'
  expect(activeMonacoTheme()).toBe('wharnex-light'); expect(activeTerminalTheme().background).toBe('#f7f8f4')
  root.dataset.contentScheme = 'dark'; expect(activeMonacoTheme()).toBe('wharnex-dark')
})
it('preserves explicit independent content schemes', () => {
  document.documentElement.dataset.contentSchemePreference = 'dark'
  expect(workbenchPalette()).toBeUndefined()
})

it('redefines the live editor palette after the accent changes', () => {
  const defineTheme = vi.fn(); configureMonacoThemes({ editor: { defineTheme } } as unknown as Parameters<typeof configureMonacoThemes>[0])
  const root = document.documentElement; root.dataset.contentSchemePreference = 'follow-ui'; root.dataset.contentScheme = 'dark'
  for (const [key, value] of Object.entries({ bg: '#13161b', text: '#edf1f7', surface: '#1b2028', accent: '#65cdbb' })) root.style.setProperty(`--theme-${key}`, value)
  expect(activeMonacoTheme()).toBe('wharnex-workbench')
  expect(defineTheme).toHaveBeenLastCalledWith('wharnex-workbench', expect.objectContaining({ colors: expect.objectContaining({ 'editor.background': '#13161b', 'editorCursor.foreground': '#65cdbb' }) }))
  root.style.setProperty('--theme-accent', '#8b5cf6'); activeMonacoTheme()
  expect(defineTheme).toHaveBeenLastCalledWith('wharnex-workbench', expect.objectContaining({ colors: expect.objectContaining({ 'editorCursor.foreground': '#8b5cf6' }) }))
})
