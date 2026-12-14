import { encodeChatAttachments, addChatAttachments } from '../../../../lib/chat/attachments/chatAttachments'
import { canonicalDirective, parseDirectives } from '../../../../lib/chat/composer/composerDirectives'

const prefix = 'WHARNEX_COMPOSER_V1\n'
const maxLength = 64 * 1024 * 1024
export type ComposerTransfer = { text: string; files: File[] }

export async function encodeComposerTransfer(text: string, files: File[]) {
  const estimated = text.length + files.reduce((total, file) => total + Math.ceil(file.size / 3) * 4, 0)
  if (estimated > maxLength) throw new Error('O composer excede o limite de cópia de 64 MiB.')
  const encoded = prefix + JSON.stringify({ text, files: await encodeChatAttachments(files) })
  if (encoded.length > maxLength) throw new Error('O composer excede o limite de cópia de 64 MiB.')
  return encoded
}

export function decodeComposerTransfer(value: string): ComposerTransfer | undefined {
  if (!value.startsWith(prefix)) return undefined
  if (value.length > maxLength) throw new Error('A cópia do composer excede 64 MiB.')
  try {
    const data = JSON.parse(value.slice(prefix.length))
    if (typeof data.text !== 'string' || !Array.isArray(data.files)) throw new Error()
    const files = data.files.map((file: { name: string; mime: string; contentBase64: string }) => {
      if (!file || typeof file.name !== 'string' || !file.name || /[/\\\0]/.test(file.name) || typeof file.mime !== 'string' || typeof file.contentBase64 !== 'string') throw new Error()
      const bytes = Uint8Array.from(atob(file.contentBase64), character => character.charCodeAt(0))
      return new File([bytes], file.name, { type: file.mime })
    })
    return { text: data.text, files }
  } catch {
    throw new Error('A cópia do composer é inválida. Volte a copiar no chat de origem.')
  }
}

/** Rename only attachment targets, never prose or unrelated directive values. */
export function mergeComposerTransfer(transfer: ComposerTransfer, current: File[], promptIndex: number) {
  const used = new Set(current.map(file => file.name.toLowerCase()))
  const names = new Map<string, string>()
  const files = transfer.files.map(file => {
    const base = file.name.replace(/^Prompt \d+ · /, `Prompt ${String(promptIndex).padStart(2, '0')} · `)
    let name = base
    let sequence = 2
    while (used.has(name.toLowerCase())) {
      const dot = base.lastIndexOf('.')
      name = dot > 0 ? `${base.slice(0, dot)} (${sequence++})${base.slice(dot)}` : `${base} (${sequence++})`
    }
    used.add(name.toLowerCase())
    names.set(file.name, name)
    return new File([file], name, { type: file.type, lastModified: file.lastModified })
  })
  let text = transfer.text
  for (const directive of parseDirectives(text).reverse()) {
    if (directive.kind !== 'see' || (directive.project !== 'upload' && directive.value.includes('|') && !directive.value.startsWith('upload|'))) continue
    const name = names.get(directive.path)
    if (name) text = text.slice(0, directive.start) + canonicalDirective({ kind: 'see', value: `upload|${name}` }) + text.slice(directive.end)
  }
  const merged = addChatAttachments(current, files)
  if (merged.error) throw new Error(merged.error)
  return { text, files: merged.files }
}

/** Freeze chat-local artifact references as portable attached bytes. */
export async function portableComposerTransfer(text: string, files: File[], resolve: (text: string, files: File[]) => Promise<File[]>) {
  let portable = text
  const attachments = [...files]
  const targets = new Map<string, string>()
  for (const directive of parseDirectives(text).reverse()) {
    const target = directive.kind === 'chat' ? directive.value : directive.kind === 'see' && directive.value.startsWith('chat|') ? directive.value.slice(5) : undefined
    if (!target) continue
    let name = targets.get(target)
    if (!name) {
      const resolved = await resolve(canonicalDirective({ kind: 'chat', value: target }), [])
      if (resolved.length !== 1) throw new Error('Não foi possível copiar a referência do chat.')
      const merged = mergeComposerTransfer({ text: '', files: resolved }, attachments, 1)
      name = merged.files[merged.files.length - 1].name
      attachments.splice(0, attachments.length, ...merged.files)
      targets.set(target, name)
    }
    portable = portable.slice(0, directive.start) + canonicalDirective({ kind: 'see', value: `upload|${name}` }) + portable.slice(directive.end)
  }
  return { text: portable, files: attachments }
}
