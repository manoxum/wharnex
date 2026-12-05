import { afterEach, expect, it, vi } from 'vitest'
import { absoluteWorkspacePath, copyEditorText } from './clipboard'
afterEach(() => {delete window.wharnessDesktop;vi.restoreAllMocks()})
it('copies full directory and file paths using the native clipboard when available', async () => {
  const writeText = vi.fn().mockResolvedValue({ok:true})
  window.wharnessDesktop = {clipboard:{writeText}} as never
  await copyEditorText(absoluteWorkspacePath('/work/project/','src/lib'))
  expect(writeText).toHaveBeenCalledWith('/work/project/src/lib')
  expect(absoluteWorkspacePath('C:\\work\\project\\','src/lib.ts')).toBe('C:\\work\\project\\src\\lib.ts')
})
it('preserves the root slash in complete paths', () => {expect(absoluteWorkspacePath('/','src/file.ts')).toBe('/src/file.ts')})
