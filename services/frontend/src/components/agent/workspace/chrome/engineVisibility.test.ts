import { expect, it } from 'vitest'
import { suspendWorkbenchEngine } from './engineVisibility'
it('keeps Codex and Claude visible in editor mode while browser engines remain suspended', () => {
  for (const engine of ['codex','claude']) expect(suspendWorkbenchEngine(true,'editor',engine,false)).toBe(false)
  expect(suspendWorkbenchEngine(true,'editor','whx',false)).toBe(true)
})
it('still suspends inactive projects and obscured engines', () => {
  expect(suspendWorkbenchEngine(false,'editor','codex',false)).toBe(true)
  expect(suspendWorkbenchEngine(true,'editor','claude',true)).toBe(true)
})
