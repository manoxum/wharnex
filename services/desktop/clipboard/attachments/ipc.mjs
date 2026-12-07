import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileClipboardPayload } from '../files/payload.mjs'

/** A previewed attachment is at most this large; anything bigger is refused before it is copied or written. */
export const MAX_ATTACHMENT_CLIPBOARD_BYTES = 32 * 1024 * 1024
const KEEP_ROOTS = 8
// nativeImage decodes only these; the renderer converts every other image to PNG first.
const IMAGE_MIMES = new Set(['image/png', 'image/jpeg'])

const bytesOf = (value) => {
  if (!(value instanceof Uint8Array || value instanceof ArrayBuffer)) throw new Error('Attachment bytes are required')
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value)
  if (!bytes.byteLength) throw new Error('Attachment is empty')
  if (bytes.byteLength > MAX_ATTACHMENT_CLIPBOARD_BYTES) throw new Error('Attachment exceeds the 32 MiB clipboard limit')
  return bytes
}
/** A bare, printable file name: never a path, never a dotfile hiding in a shared folder. */
export const clipboardFileName = (value) => {
  const base = path.basename(String(value || '').replaceAll('\\', '/')).replace(/[\u0000-\u001f<>:"|?*]/g, '_').replace(/^\.+/, '').slice(0, 120)
  return base || 'anexo'
}

/**
 * Human "copy" actions of the attachment preview. Bytes arrive from the trusted frontend only, are bounded, and
 * are never executed: an image goes on the clipboard as pixels, a file as a reference to a private temporary copy.
 */
export function registerAttachmentClipboardIPC({ ipcMain, trustedSender, clipboard, ClipboardItem, nativeImage, app, platform = process.platform }) {
  const root = () => path.join(app.getPath('temp'), 'wharnex-attachment-copies')
  ipcMain.handle('wharnex:clipboard:write-image', async (event, request) => {
    trustedSender(event)
    if (!IMAGE_MIMES.has(String(request?.mime || '').toLowerCase())) throw new Error('Only PNG or JPEG images can be copied')
    const image = nativeImage.createFromBuffer(Buffer.from(bytesOf(request?.bytes)))
    if (image.isEmpty()) throw new Error('The image could not be decoded')
    clipboard.writeImage(image)
    return { ok: true }
  })
  ipcMain.handle('wharnex:clipboard:write-attachment-file', async (event, request) => {
    trustedSender(event)
    const bytes = bytesOf(request?.bytes)
    const base = root()
    await mkdir(base, { recursive: true, mode: 0o700 })
    const directory = await mkdtemp(path.join(base, 'copy-'))
    const filePath = path.join(directory, clipboardFileName(request?.name))
    await writeFile(filePath, bytes, { mode: 0o600 })
    await clipboard.write([new ClipboardItem(fileClipboardPayload([pathToFileURL(filePath).href], 'copy', platform))])
    await prune(base)
    return { ok: true, name: path.basename(filePath) }
  })
}

// The pasted reference must outlive this call, so earlier copies go only once newer ones exist.
async function prune(base) {
  const { readdir } = await import('node:fs/promises')
  const names = (await readdir(base)).filter((name) => name.startsWith('copy-')).sort()
  await Promise.all(names.slice(0, -KEEP_ROOTS).map((name) => rm(path.join(base, name), { recursive: true, force: true })))
}
