import { expect, it, vi } from 'vitest'
import type * as Monaco from 'monaco-editor'
import { createModelAccess } from './access'
it('isolates equal relative paths across projects and disposes only their owner', () => {
  const dispose = vi.fn()
  const getModel = vi.fn(() => ({ dispose }))
  const access = createModelAccess(() => ({ Uri: { from: (value: {path:string}) => value.path }, editor: { getModel } }) as unknown as typeof Monaco)
  expect(access.uri('src/main.ts', '/work/a/')).toBe('/work/a/src/main.ts')
  expect(access.uri('src/main.ts', '/work/b')).toBe('/work/b/src/main.ts')
  expect(access.uri('src/main.ts', 'C:\\work\\a')).toBe('/C:/work/a/src/main.ts')
  access.dispose('src/main.ts', '/work/a')
  expect(getModel).toHaveBeenCalledWith('/work/a/src/main.ts')
  expect(dispose).toHaveBeenCalledOnce()
})
it('permits cleanup before the runtime is loaded', () => {
  expect(() => createModelAccess(() => undefined).dispose('src/main.ts', '/work/a')).not.toThrow()
})
