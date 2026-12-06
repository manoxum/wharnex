import { afterEach, expect, it, vi } from 'vitest'
import { observeCliActivity, ownCliActivity } from './activityStore'

afterEach(() => vi.useRealTimers())

it('is observable only while a terminal owns the chat, and counts as starting only briefly', () => {
  vi.useFakeTimers()
  expect(observeCliActivity('chat-x')).toBeUndefined()
  const owned = ownCliActivity('chat-x')
  const observer = observeCliActivity('chat-x')!
  expect([observer.activity(), observer.starting()]).toEqual(['unknown', true])
  vi.advanceTimersByTime(16_000)
  expect(observer.starting()).toBe(false)
  owned.report('idle')
  expect([observer.activity(), observer.starting()]).toEqual(['idle', false])
  owned.dispose()
  expect(observeCliActivity('chat-x')).toBeUndefined()
})
