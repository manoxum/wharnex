import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { readCliActivity } from '../../../lib/engine/activity'
import { useTerminalActivity } from './useTerminalActivity'
afterEach(() => vi.restoreAllMocks())
it('restores a proven native working session after old idle replay, without overriding a newer live completion', () => {
  vi.spyOn(Date, 'now').mockReturnValue(3000)
  const { result, unmount } = renderHook(() => useTerminalActivity('native-activity', 'codex', 0))
  act(() => result.current.output('\x1b]2;WHARNEX:idle\x07'))
  act(() => result.current.native('working', new Date(2000).toISOString(), false))
  expect(readCliActivity('native-activity')).toBe('idle')
  act(() => result.current.native('working', new Date(2000).toISOString(), true))
  expect(readCliActivity('native-activity')).toBe('working')
  act(() => result.current.output('\x1b]2;WHARNEX:idle\x07'))
  act(() => result.current.native('working', new Date(2000).toISOString(), true))
  expect(readCliActivity('native-activity')).toBe('idle')
  act(() => result.current.native('working', new Date(4000).toISOString(), true))
  expect(readCliActivity('native-activity')).toBe('working')
  act(() => result.current.closed())
  expect(readCliActivity('native-activity')).toBe('idle')
  unmount()
})
