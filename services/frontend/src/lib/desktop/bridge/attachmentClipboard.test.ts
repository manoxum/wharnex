import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyAttachmentFile, copyAttachmentImage, MAX_ATTACHMENT_COPY_BYTES } from './attachmentClipboard'

const png = new File([new Uint8Array([137, 80, 78, 71])], 'shot.png', { type: 'image/png' })
const install = (clipboard: object) => Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { clipboard } })
afterEach(() => { delete window.wharnessDesktop })

describe('attachment clipboard', () => {
  it('sends a PNG as an image and a file as a named private copy', async () => {
    const writeImage = vi.fn().mockResolvedValue({ ok: true }), writeAttachmentFile = vi.fn().mockResolvedValue({ ok: true, name: 'shot.png' })
    install({ writeImage, writeAttachmentFile })
    await copyAttachmentImage(png)
    expect(writeImage).toHaveBeenCalledWith({ mime: 'image/png', bytes: new Uint8Array([137, 80, 78, 71]) })
    await copyAttachmentFile(png)
    expect(writeAttachmentFile).toHaveBeenCalledWith({ name: 'shot.png', bytes: new Uint8Array([137, 80, 78, 71]) })
  })
  it('refuses empty or oversized attachments and a missing Desktop file bridge', async () => {
    install({})
    await expect(copyAttachmentFile(png)).rejects.toThrow(/Desktop/)
    await expect(copyAttachmentFile(new File([], 'empty.txt'))).rejects.toThrow(/vazio/)
    const huge = new File([], 'huge.bin'); Object.defineProperty(huge, 'size', { value: MAX_ATTACHMENT_COPY_BYTES + 1 })
    await expect(copyAttachmentImage(huge)).rejects.toThrow(/32 MiB/)
  })
  it('reports a Desktop refusal', async () => {
    install({ writeAttachmentFile: vi.fn().mockResolvedValue({ ok: false, name: '' }) })
    await expect(copyAttachmentFile(png)).rejects.toThrow(/copiar o ficheiro/)
  })
})
