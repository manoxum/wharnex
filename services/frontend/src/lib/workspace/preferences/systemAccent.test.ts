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

it.each([
  ['#757575', '#ffffff'],
  ['#767676', '#000000'],
])('picks the higher-contrast fallback foreground for %s', (background, foreground) => {
  applySystemAccent(background)
  expect(document.documentElement.style.getPropertyValue('--system-accent-foreground')).toBe(foreground)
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

it('notifies appearance subscribers and ignores callbacks after cleanup', async () => {
  const { currentSystemAccent, subscribeSystemAccent } = await import('./systemAccent')
  const changed = vi.fn()
  const unsubscribe = subscribeSystemAccent(changed)
  applySystemAccent('#224466')
  expect(currentSystemAccent()).toBe('#224466')
  expect(changed).toHaveBeenCalledOnce()
  applySystemAccent()
  expect(currentSystemAccent()).toBeUndefined()
  unsubscribe()
  applySystemAccent('#224466')
  expect(changed).toHaveBeenCalledTimes(2)

  let listener: (color?: string) => void = () => {}
  vi.stubGlobal('wharnessDesktop', { windows: {
    info: async () => ({ systemAccent: '#112233' }),
    onSystemAccent: (callback: typeof listener) => { listener = callback; return () => {} },
  } })
  const stop = initializeSystemAccent()
  stop()
  listener('#ff0000')
  await Promise.resolve()
  expect(currentSystemAccent()).toBe('#224466')
})
