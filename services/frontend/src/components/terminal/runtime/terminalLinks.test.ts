import { describe, expect, it, vi } from 'vitest'
import { openableTerminalLink, terminalLinkHandler } from './terminalLinks'

describe('terminal links', () => {
  it('accepts only web URLs', () => {
    expect(openableTerminalLink('https://claude.ai/artifact/abc')).toBe('https://claude.ai/artifact/abc')
    expect(openableTerminalLink('http://localhost:5173/')).toBe('http://localhost:5173/')
    expect(openableTerminalLink('file:///etc/passwd')).toBe('')
    expect(openableTerminalLink('javascript:alert(1)')).toBe('')
    expect(openableTerminalLink('not a url')).toBe('')
  })

  it('opens the link directly without a native confirmation', () => {
    const open = vi.fn()
    const confirm = vi.spyOn(window, 'confirm')
    const event = new MouseEvent('click', { cancelable: true })
    terminalLinkHandler(open).activate(event, 'https://claude.ai/artifact/abc', undefined as never)
    expect(open).toHaveBeenCalledWith('https://claude.ai/artifact/abc')
    expect(confirm).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)
  })

  it('ignores non-web schemes', () => {
    const open = vi.fn()
    terminalLinkHandler(open).activate(new MouseEvent('click'), 'file:///etc/passwd', undefined as never)
    expect(open).not.toHaveBeenCalled()
  })

  it('opens a new window with the real URL by default', () => {
    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(null)
    terminalLinkHandler().activate(new MouseEvent('click'), 'https://example.com/', undefined as never)
    expect(windowOpen).toHaveBeenCalledWith('https://example.com/', '_blank', 'noopener,noreferrer')
  })
})
