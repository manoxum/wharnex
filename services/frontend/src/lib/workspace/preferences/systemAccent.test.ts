import { afterEach, expect, it, vi } from 'vitest'
import { applySystemAccent, initializeSystemAccent } from './systemAccent'

afterEach(() => { applySystemAccent(); vi.unstubAllGlobals() })

it('accepts native RGB metadata and selects readable foreground colors', () => {
  applySystemAccent('#ffcc00')
  expect(document.documentElement.style.getPropertyValue('--system-accent')).toBe('#ffcc00')
  expect(document.documentElement.style.getPropertyValue('--system-accent-foreground')).toBe('#000000')
  applySystemAccent('#112233')
  expect(document.documentElement.style.getPropertyValue('--system-accent-foreground')).toBe('#ffffff')
  applySystemAccent('invalid')
  expect(document.documentElement.hasAttribute('data-system-accent')).toBe(false)
})

it('keeps a live native change when the initial snapshot arrives later', async () => {
  let listener: (color?: string) => void = () => {}
  let resolve: (info: { systemAccent: string }) => void = () => {}
  const info = new Promise<{ systemAccent: string }>(done => { resolve = done })
  const unsubscribe = vi.fn()
  vi.stubGlobal('wharnessDesktop', { windows: {
    info: () => info,
    onSystemAccent: (callback: typeof listener) => { listener = callback; return unsubscribe },
  } })
  const stop = initializeSystemAccent()
  listener('#cc3300')
  resolve({ systemAccent: '#00ff00' })
  await info
  expect(document.documentElement.style.getPropertyValue('--system-accent')).toBe('#cc3300')
  stop()
  expect(unsubscribe).toHaveBeenCalledOnce()
})
