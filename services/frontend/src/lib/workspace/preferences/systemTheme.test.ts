import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyUIPreferences, subscribeUIPreferences } from './uiPreferences'

afterEach(() => { localStorage.clear(); vi.unstubAllGlobals() })

describe('system-aware Original', () => {
  it('updates shell and follow-ui content on OS changes and releases its listener', () => {
    const media = new EventTarget() as EventTarget & { matches: boolean }
    media.matches = false
    vi.stubGlobal('matchMedia', () => media)
    applyUIPreferences({ theme: 'original' })
    const listener = vi.fn()
    const stop = subscribeUIPreferences(listener)
    expect(document.documentElement.dataset.theme).toBe('light')
    media.matches = true
    media.dispatchEvent(new Event('change'))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.dataset.contentScheme).toBe('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    media.matches = false
    media.dispatchEvent(new Event('change'))
    expect(document.documentElement.dataset.theme).toBe('light')
    stop()
    media.matches = true
    media.dispatchEvent(new Event('change'))
    expect(listener).toHaveBeenCalledTimes(2)
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('preserves explicit light UI and dark content across system changes', () => {
    const media = new EventTarget() as EventTarget & { matches: boolean }
    media.matches = true
    vi.stubGlobal('matchMedia', () => media)
    localStorage.setItem('kernl.ui.preferences.v1', JSON.stringify({ theme: 'vscode-light', contentScheme: 'dark' }))
    const stop = subscribeUIPreferences(() => undefined)
    media.dispatchEvent(new Event('change'))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.contentScheme).toBe('dark')
    stop()
  })
})
