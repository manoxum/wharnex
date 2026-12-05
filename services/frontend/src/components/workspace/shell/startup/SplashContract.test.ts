import { afterEach, expect, it, vi } from 'vitest'
import { splashPage } from '../../../../../../desktop/splash/view/page.mjs'
import { splashRenderer } from '../../../../../../desktop/splash/view/renderer.mjs'
const api = window as unknown as { setSplashState: (state: Record<string, unknown>) => { collapsed: boolean; copy: boolean }; setCopyResult: (success: boolean) => void }
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; Reflect.deleteProperty(window, 'setSplashState'); Reflect.deleteProperty(window, 'setCopyResult') })
function open() {
  vi.useFakeTimers()
  document.body.innerHTML = new DOMParser().parseFromString(splashPage('v1.2.3.4'), 'text/html').body.innerHTML
  new Function('window', 'document', splashRenderer)(window, document)
}
it('retains log expansion, copy feedback, failure states and untrusted output as text', () => {
  open()
  const entries = [{ at: '2026-12-05T12:00:00Z', stream: 'stderr', text: '<img src=x onerror=alert(1)>' }]
  expect(api.setSplashState({ status: 'Loading', entries, failed: false }).collapsed).toBe(true)
  expect(document.querySelector('#logs img')).toBeNull()
  expect(document.getElementById('logs')!.textContent).toContain(entries[0].text)
  document.getElementById('toggle-output')!.click()
  document.getElementById('copy-output')!.click()
  const action = api.setSplashState({ status: 'Failed', entries: [], latest: entries[0], append: true, from: 1, failed: true })
  expect(action).toEqual({ collapsed: false, copy: true })
  expect(document.getElementById('logs')!.hidden).toBe(false)
  expect(document.body.classList.contains('failed')).toBe(true)
  api.setCopyResult(true)
  expect(document.getElementById('copy-output')!.dataset.state).toBe('success')
  expect(api.setSplashState({ status: 'Failed', entries: [], append: true, from: 1, failed: true }).copy).toBe(false)
})
it('appends output without duplicates and retains the version and close action', () => {
  open()
  const entry = { at: '2026-12-05T12:00:00Z', stream: 'stdout', text: 'Ready' }
  api.setSplashState({ status: 'Ready', entries: [entry], from: 0, append: true })
  api.setSplashState({ status: 'Ready', entries: [entry], from: 0, append: true })
  expect(document.querySelectorAll('#logs .line')).toHaveLength(1)
  expect(document.body.textContent).toContain('v1.2.3.4')
  expect(splashPage('<script>')).not.toContain('VERSION <script>')
  const close = vi.spyOn(window, 'close').mockImplementation(() => {})
  document.getElementById('close')!.click(); expect(close).toHaveBeenCalledOnce(); close.mockRestore()
})
