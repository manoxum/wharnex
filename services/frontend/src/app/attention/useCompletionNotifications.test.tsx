import { renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import * as attention from '../../lib/attention'
import { completionItemFixture } from '../../lib/attention/center/nativeCompletion.fixtures'
import { useCompletionNotifications } from './useCompletionNotifications'

vi.mock('../../lib/desktop/bridge/desktop', () => ({ desktopBridge: () => undefined }))
afterEach(() => vi.restoreAllMocks())

it('sounds fresh completions without requiring native notifications and never repeats a poll', () => {
  const play = vi.spyOn(attention, 'playCompletionSound').mockImplementation(() => undefined)
  const old = completionItemFixture()
  const { rerender } = renderHook(({ items }) => useCompletionNotifications('/work/project', items), { initialProps: { items: [old] } })
  expect(play).not.toHaveBeenCalled()
  const current = { ...old, id: 'new-completion', occurredAt: new Date(Date.now() + 10).toISOString() }
  rerender({ items: [old, current] })
  rerender({ items: [{ ...current }] })
  expect(play).toHaveBeenCalledTimes(1)
  expect(play).toHaveBeenCalledWith('/work/project:new-completion', current.occurredAt)
})
