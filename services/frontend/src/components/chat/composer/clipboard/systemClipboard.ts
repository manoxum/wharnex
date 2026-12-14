import { writeClipboard } from './text'

const attribute = 'data-wharnex-composer'

/** HTML carries the portable envelope; other applications receive readable text. */
export async function writeComposerClipboard(envelope: string, text: string) {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    await writeClipboard(envelope)
    return
  }
  const escaped = text.replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]!)
  const payload = encodeURIComponent(envelope).replace(/'/g, '%27')
  const html = `<pre ${attribute}="${payload}">${escaped}</pre>`
  await navigator.clipboard.write([new ClipboardItem({
    'text/plain': new Blob([text], { type: 'text/plain' }),
    'text/html': new Blob([html], { type: 'text/html' }),
  })])
}

export function readComposerClipboard(clipboard: DataTransfer) {
  const text = clipboard.getData?.('text/plain') || ''
  if (text.startsWith('WHARNEX_COMPOSER_V1\n')) return text
  const html = clipboard.getData?.('text/html') || ''
  if (!html.includes(attribute)) return ''
  if (html.length > 200 * 1024 * 1024) throw new Error('A cópia do composer excede o limite permitido.')
  const payload = new DOMParser().parseFromString(html, 'text/html').querySelector(`[${attribute}]`)?.getAttribute(attribute)
  if (!payload) return ''
  try { return decodeURIComponent(payload) } catch { throw new Error('A cópia do composer é inválida.') }
}
