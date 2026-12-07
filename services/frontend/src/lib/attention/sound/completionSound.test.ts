import { afterEach, expect, it, vi } from 'vitest'
import { playCompletionSound } from './completionSound'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

it('plays a quiet two-note chime once and releases the audio context', async () => {
  vi.useFakeTimers()
  const stop = vi.fn(), start = vi.fn(), close = vi.fn().mockResolvedValue(undefined)
  const envelope = { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }
  const createOscillator = vi.fn(() => ({ frequency: { value: 0 }, connect: vi.fn(), start, stop }))
  const createGain = vi.fn(() => ({ gain: envelope, connect: vi.fn() }))
  const Audio = vi.fn(function () { return { state: 'running', currentTime: 0, destination: {}, resume: vi.fn().mockResolvedValue(undefined), close, createOscillator, createGain } })
  vi.stubGlobal('AudioContext', Audio)
  playCompletionSound('old-completion', '2000-01-01T00:00:00Z')
  playCompletionSound('invalid-completion', 'invalid')
  expect(Audio).not.toHaveBeenCalled()
  const at = new Date().toISOString()
  playCompletionSound('sound-test', at)
  playCompletionSound('sound-test', at)
  await Promise.resolve()
  expect(Audio).toHaveBeenCalledTimes(1)
  expect(createOscillator).toHaveBeenCalledTimes(2)
  expect(start).toHaveBeenCalledTimes(2)
  expect(stop).toHaveBeenCalledTimes(2)
  expect(envelope.linearRampToValueAtTime).toHaveBeenCalledWith(0.035, 0.012)
  await vi.advanceTimersByTimeAsync(700)
  expect(close).toHaveBeenCalledTimes(1)
})

it('does not fail the task when audio is unavailable or denied', () => {
  vi.stubGlobal('AudioContext', undefined)
  expect(() => playCompletionSound('no-audio', new Date().toISOString())).not.toThrow()
  vi.stubGlobal('AudioContext', vi.fn(function () { throw new Error('denied') }))
  expect(() => playCompletionSound('denied-audio', new Date().toISOString())).not.toThrow()
})
