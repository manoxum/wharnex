import { desktopBridge } from './desktop'

/** Same bound the Desktop enforces; refusing here avoids reading a huge file into memory first. */
export const MAX_ATTACHMENT_COPY_BYTES = 32 * 1024 * 1024
const native = (mime: string) => mime === 'image/png' || mime === 'image/jpeg'

export const canCopyAttachmentFile = () => Boolean(desktopBridge()?.clipboard?.writeAttachmentFile)
export const canCopyAttachmentImage = () => Boolean(desktopBridge()?.clipboard?.writeImage) || typeof ClipboardItem !== 'undefined'

/** Re-encode any image the browser can decode (WebP, GIF, SVG…) as PNG, the one format every clipboard accepts. */
async function toPNG(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width; canvas.height = bitmap.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!png) throw new Error('Não foi possível converter a imagem.')
    return png
  } finally { bitmap.close() }
}
function assertSize(file: File) {
  if (file.size > MAX_ATTACHMENT_COPY_BYTES) throw new Error('O anexo excede o limite de 32 MiB para copiar.')
  if (!file.size) throw new Error('O anexo está vazio.')
}

/** Put the attachment on the system clipboard as a picture, ready to paste into any app. */
export async function copyAttachmentImage(file: File): Promise<void> {
  assertSize(file)
  const mime = file.type.toLowerCase().split(';', 1)[0]
  const image = native(mime) ? file : await toPNG(file)
  const type = native(mime) ? mime : 'image/png'
  const bridge = desktopBridge()?.clipboard
  if (bridge?.writeImage) {
    const result = await bridge.writeImage({ mime: type, bytes: new Uint8Array(await image.arrayBuffer()) })
    if (!result.ok) throw new Error('Não foi possível copiar a imagem.')
    return
  }
  // Browsers only accept PNG through the async clipboard.
  const png = type === 'image/png' ? image : await toPNG(image)
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}

/** Put the attachment on the system clipboard as a file, so a file manager or chat app can paste it. */
export async function copyAttachmentFile(file: File): Promise<void> {
  assertSize(file)
  const bridge = desktopBridge()?.clipboard
  if (!bridge?.writeAttachmentFile) throw new Error('Copiar o ficheiro requer o Wharnex Desktop.')
  const result = await bridge.writeAttachmentFile({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })
  if (!result.ok) throw new Error('Não foi possível copiar o ficheiro.')
}
