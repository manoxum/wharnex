import { expect, it } from 'vitest'
import { resolveAPIOrigin } from './apiOrigin'
it('uses the serving gateway when a production build omits the API variable', () => { expect(resolveAPIOrigin(undefined, true)).toBe('') })
it('preserves a configured origin and an explicit same-origin value', () => {
  expect(resolveAPIOrigin('https://example.test', true)).toBe('https://example.test')
  expect(resolveAPIOrigin('', false)).toBe('')
})
it('retains the direct API default for Vite development', () => { expect(resolveAPIOrigin(undefined, false)).toBe('http://127.0.0.1:8888') })
