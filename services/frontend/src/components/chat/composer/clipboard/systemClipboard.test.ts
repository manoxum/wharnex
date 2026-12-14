import { afterEach, describe, expect, it, vi } from 'vitest'
import { readComposerClipboard, writeComposerClipboard } from './systemClipboard'

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
})

function clipboard(text: string, html = '') {
  return { getData: (kind: string) => kind === 'text/html' ? html : kind === 'text/plain' ? text : '' } as DataTransfer
}

describe('system composer clipboard', () => {
  it('writes readable plain text alongside an HTML envelope and reads it back', async () => {
    let content: Record<string, Blob> = {}
    vi.stubGlobal('ClipboardItem', class {
      constructor(value: Record<string, Blob>) { content = value }
    })
    const write = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write } })
    const envelope = 'WHARNEX_COMPOSER_V1\n{"text":"á <b>","files":[]}'
    await writeComposerClipboard(envelope, 'á <b>')
    expect(write).toHaveBeenCalledOnce()
    const read = (blob: Blob) => new Promise<string>(resolve => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.readAsText(blob)
    })
    expect(await read(content['text/plain'])).toBe('á <b>')
    const html = await read(content['text/html'])
    expect(html).toContain('&lt;b&gt;')
    expect(readComposerClipboard(clipboard('á <b>', html))).toBe(envelope)
  })

  it('falls back to the complete text envelope when HTML clipboard writes are unavailable', async () => {
    vi.stubGlobal('ClipboardItem', undefined)
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    await writeComposerClipboard('WHARNEX_COMPOSER_V1\npayload', 'text')
    expect(writeText).toHaveBeenCalledWith('WHARNEX_COMPOSER_V1\npayload')
    expect(readComposerClipboard(clipboard('ordinary', '<b>ordinary</b>'))).toBe('')
  })
})
