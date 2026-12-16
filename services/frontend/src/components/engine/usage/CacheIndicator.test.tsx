import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CacheIndicator } from './CacheIndicator'
import type { CliUsageSnapshot } from '../../../lib/transport/http/api'

const snapshot: CliUsageSnapshot = { engine: 'claude', context_tokens: 10000, context_window: 200000, cache_read_tokens: 9000, cache_ttl_seconds: 3600, last_activity_at: '2026-12-03T10:00:00Z' }
afterEach(() => vi.useRealTimers())

it('counts down an estimated Claude lifetime and expires without provider requests', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-03T10:59:58Z'))
  const view = render(<CacheIndicator usage={snapshot} engine="claude"/>)
  expect(screen.getByRole('timer').textContent).toBe('~0:02')
  expect(screen.getByRole('timer').title).toContain('estimativa')
  expect(screen.getByRole('timer').classList.contains('!text-whx-danger')).toBe(false)
  expect(screen.getByRole('timer').querySelector('.lucide-clock')).toBeTruthy()
  act(() => vi.advanceTimersByTime(2000))
  const cold = screen.getByLabelText('Cache do prompt')
  expect(cold.textContent).toBe('frio')
  expect(cold.classList.contains('!text-whx-danger')).toBe(true)
  expect(cold.firstElementChild?.classList.contains('lucide-triangle-alert')).toBe(true)
  expect(cold.querySelector('.lucide-clock')).toBeNull()
  view.rerender(<CacheIndicator usage={{ ...snapshot, last_activity_at: '2026-12-03T11:00:00Z' }} engine="claude"/>)
  expect(screen.getByRole('timer').textContent).toBe('~60m')
  expect(screen.getByRole('timer').classList.contains('!text-whx-danger')).toBe(false)
  expect(screen.getByRole('timer').querySelector('.lucide-clock')).toBeTruthy()
})

it('shows Codex reuse as a past observation without inventing an expiry', () => {
  render(<CacheIndicator usage={{ ...snapshot, engine: 'codex', cache_ttl_seconds: 0 }} engine="codex"/>)
  expect(screen.getByLabelText('Cache do prompt').textContent).toBe('Cache 90%')
  expect(screen.getByLabelText('Cache do prompt').title).toContain('9k (90%)')
  expect(screen.queryByRole('timer')).toBeNull()
})

it('distinguishes waiting for data, unknown TTL, and a request without cache hits', () => {
  const view = render(<CacheIndicator usage={null} engine="claude"/>)
  expect(screen.getByLabelText('Cache do prompt').textContent).toBe('Cache —')
  view.rerender(<CacheIndicator usage={{ ...snapshot, cache_ttl_seconds: 0 }} engine="claude"/>)
  expect(screen.getByLabelText('Cache do prompt').textContent).toBe('Cache 90%')
  view.rerender(<CacheIndicator usage={{ ...snapshot, cache_ttl_seconds: 0, cache_read_tokens: 0 }} engine="claude"/>)
  expect(screen.getByLabelText('Cache do prompt').textContent).toBe('Cache auto')
  expect(screen.getByLabelText('Cache do prompt').title).toContain('0 (0%)')
})
