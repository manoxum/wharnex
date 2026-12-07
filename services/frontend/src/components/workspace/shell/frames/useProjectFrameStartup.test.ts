import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ACTIVE_PROJECT_START_GRACE_MS, BACKGROUND_PROJECT_START_MS, useProjectFrameStartup } from './useProjectFrameStartup'

afterEach(() => vi.useRealTimers())

it('prioritizes explicit selection, staggers background restoration, and keeps started frames resident', () => {
  vi.useFakeTimers()
  const projects = ['early', 'active', 'later', 'last']
  const initialProps: { ready: string[] } = { ready: [] }
  const view = renderHook(({ ready }) => useProjectFrameStartup(projects, ready), { initialProps })
  act(() => view.result.current.activate('active'))
  expect([...view.result.current.started]).toEqual(['active'])

  act(() => vi.advanceTimersByTime(ACTIVE_PROJECT_START_GRACE_MS - 1))
  expect(view.result.current.started.size).toBe(1)
  act(() => view.result.current.activate('later'))
  expect([...view.result.current.started]).toEqual(['active', 'later'])

  view.rerender({ ready: ['later'] })
  act(() => vi.advanceTimersByTime(BACKGROUND_PROJECT_START_MS))
  expect([...view.result.current.started]).toEqual(['active', 'later', 'early'])
  act(() => vi.advanceTimersByTime(BACKGROUND_PROJECT_START_MS))
  expect([...view.result.current.started]).toEqual(['active', 'later', 'early', 'last'])
})

it('starts background restoration even when the selected project is slow to paint', () => {
  vi.useFakeTimers()
  const view = renderHook(() => useProjectFrameStartup(['active', 'background'], []))
  act(() => view.result.current.activate('active'))
  act(() => vi.advanceTimersByTime(ACTIVE_PROJECT_START_GRACE_MS))
  expect([...view.result.current.started]).toEqual(['active', 'background'])
})
