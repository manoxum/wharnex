import { describe, expect, it } from 'vitest'
import { decodeComposerTransfer, encodeComposerTransfer, mergeComposerTransfer, portableComposerTransfer } from './transfer'

describe('composer transfer', () => {
  it('round trips exact text, directive rules, unicode, blank lines and binary attachments', async () => {
    const text = 'Olá\n\n@{[ref]core/src|!auto|+*.ts|-secret}\n@{[see]upload|foto.png}\n\n'
    const file = new File([new Uint8Array([0, 255, 1])], 'foto.png', { type: 'image/png' })
    const result = decodeComposerTransfer(await encodeComposerTransfer(text, [file]))!
    expect(result.text).toBe(text)
    expect(result.files[0].name).toBe(file.name)
    expect(result.files[0].type).toBe(file.type)
    expect(await encodeComposerTransfer(result.text, result.files)).toBe(await encodeComposerTransfer(text, [file]))
  })

  it('renumbers prompt attachments and rewrites only their exact targets on collision', () => {
    const name = 'Prompt 01 · Pasted Text 01.txt'
    const target = 'Prompt 09 · Pasted Text 01.txt'
    const text = `${name}\n@{[see]upload|${name}} @{[see]${name}} @{[file]src/a.ts}\n\n`
    const result = mergeComposerTransfer({ text, files: [new File(['incoming'], name)] }, [new File(['existing'], target)], 9)
    expect(result.files.map(file => file.name)).toEqual([target, 'Prompt 09 · Pasted Text 01 (2).txt'])
    expect(result.text).toBe(`${name}\n@{[see]upload|Prompt 09 · Pasted Text 01 (2).txt} @{[see]upload|Prompt 09 · Pasted Text 01 (2).txt} @{[file]src/a.ts}\n\n`)
  })

  it('rejects oversized attachments before reading their bytes', async () => {
    const file = new File(['small'], 'large.bin')
    Object.defineProperty(file, 'size', { value: 64 * 1024 * 1024 })
    await expect(encodeComposerTransfer('', [file])).rejects.toThrow('64 MiB')
  })

  it('rejects malformed transfers and leaves ordinary text alone', () => {
    expect(decodeComposerTransfer('plain text')).toBeUndefined()
    expect(() => decodeComposerTransfer('WHARNEX_COMPOSER_V1\n{}')).toThrow('inválida')
    expect(() => decodeComposerTransfer('WHARNEX_COMPOSER_V1\n{"text":"a","files":[{"name":"../a","mime":"","contentBase64":"YQ=="}]}')).toThrow('inválida')
  })

  it('materializes chat artifacts once and preserves their spotlight targets', async () => {
    let calls = 0
    const result = await portableComposerTransfer('@{[chat]artifact|a} / @{[see]chat|artifact|a}', [], async () => {
      calls++
      return [new File(['artifact'], 'report.md')]
    })
    expect(calls).toBe(1)
    expect(result.files).toHaveLength(1)
    expect(result.text).toBe('@{[see]upload|report.md} / @{[see]upload|report.md}')
  })
})
