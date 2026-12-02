import { describe, expect, it, vi } from 'vitest'
import { createCliActivityReader } from './terminalActivity'
import { ownCliActivity, readCliActivity } from './activityStore'

const osc = (value: string) => `\x1b]${value}\x07`
describe('CLI lifecycle metadata', () => {
  it('detects Codex work, approvals and completion without reading model prose', () => {
    const report = vi.fn(), read = createCliActivityReader('codex', report)
    read(osc('7501;state=working:app=codex'))
    read(osc('7501;state=blocked:app=codex:reason=permission'))
    read(osc('7501;state=done:app=codex'))
    expect(report.mock.calls.flat()).toEqual(['working', 'blocked', 'idle'])
    read('Working... Task complete. Ready. This is assistant output.')
    read(osc('7501;state=working:app=unrelated'))
    expect(report).toHaveBeenCalledTimes(3)
  })
  it('supports status-only Codex titles and split terminal frames', () => {
    const report = vi.fn(), read = createCliActivityReader('codex', report)
    for (const part of ['\x1b', ']0;Think', 'ing\x1b', '\\']) read(part)
    expect(report).toHaveBeenLastCalledWith('working')
    read(osc('0;Ready'))
    expect(report).toHaveBeenLastCalledWith('idle')
  })
  it('keeps Claude tool output from resetting a turn and stops on its lifecycle marker', () => {
    const report = vi.fn(), read = createCliActivityReader('claude', report)
    read(osc('2;WHARNEX:working'))
    read(osc('9;4;0')) // Native progress can clear between tool calls.
    expect(report.mock.calls.flat()).toEqual(['working'])
    read(osc('2;WHARNEX:idle'))
    expect(report).toHaveBeenLastCalledWith('idle')
  })
  it('publishes only the last replayed status and bounds incomplete sequences', () => {
    const report = vi.fn(), read = createCliActivityReader('codex', report)
    read(osc('0;Working') + osc('0;Ready'))
    expect(report.mock.calls.flat()).toEqual(['idle'])
    read('\x1b]' + 'x'.repeat(5000))
    read(osc('0;Working'))
    expect(report).toHaveBeenLastCalledWith('working')
  })
  it('isolates background chats and ignores callbacks from an obsolete PTY generation', () => {
    const a = ownCliActivity('a'), b = ownCliActivity('b')
    a.report('working'); b.report('idle')
    expect(readCliActivity('a')).toBe('working')
    expect(readCliActivity('b')).toBe('idle')
    const replacement = ownCliActivity('a')
    replacement.report('working'); a.report('idle'); a.dispose()
    expect(readCliActivity('a')).toBe('working')
    replacement.dispose(); b.dispose()
    expect(readCliActivity('a')).toBe('unknown')
  })
})
