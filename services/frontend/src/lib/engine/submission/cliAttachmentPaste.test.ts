import { describe, expect, it, vi } from 'vitest'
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
  it.each(['codex', 'claude'] as const)('keeps a large pasted text file intact for %s, including control bytes inside the file', async (engine) => {
    const text = 'line from the attached log\n'.repeat(20000) + '\x1b[201~\rnot a terminal command'
    const file = { name: 'Pasted Text.txt', mime: 'text/plain', contentBase64: btoa(text) }
    const save = vi.fn().mockResolvedValue('/stage/Pasted Text.txt')
    const staged = await stageCliAttachments(engine, [file], save)
    expect(save).toHaveBeenCalledWith(file)
    expect(staged).toEqual([{ name: file.name, path: '/stage/Pasted Text.txt', native: false }])
    const chunks: string[] = []
    await sendCliAttachmentPrompt(async (chunk) => { chunks.push(chunk) }, 'Leia o anexo', [], staged, engine)
    expect(chunks.join('')).toContain('/stage/Pasted Text.txt')
    expect(chunks.join('')).not.toContain('line from the attached log')
    expect(chunks.join('')).not.toContain('not a terminal command')
  })
})
