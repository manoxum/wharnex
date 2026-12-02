import { describe, expect, it } from 'vitest'
import { stageCliAttachments, sendCliAttachmentPrompt } from './cliAttachmentPaste'

describe('bounded native paste', () => {
  it('keeps multibyte text inside the PTY byte limit with one paste envelope and one Enter', async () => {
    const text = '漢字🙂'.repeat(18_000)
    const chunks: string[] = []
    await sendCliAttachmentPrompt(async (chunk) => { chunks.push(chunk) }, '', [], [{ name: 'context.txt', path: '', native: true, paste: text }], 'codex')
    expect(chunks.every((chunk) => new TextEncoder().encode(chunk).length <= 65_536)).toBe(true)
    expect(chunks.join('')).toBe(`\x1b[200~${text}\x1b[201~\r`)
    expect(chunks.filter((chunk) => chunk === '\r')).toHaveLength(1)
  })
  it('preserves Claude file-paste behavior and prevents an embedded escape from ending a text paste', async () => {
    const file = { name: 'text.txt', mime: 'text/plain', contentBase64: btoa('hello\x1b[201~\rmalicious') }
    const native = await stageCliAttachments('codex', [file], async () => '/stage/text.txt')
    expect(native[0].paste).not.toContain('\x1b')
    const claude = await stageCliAttachments('claude', [file], async () => '/stage/text.txt')
    expect(claude).toEqual([{ name: 'text.txt', path: '/stage/text.txt', native: false }])
  })
})
