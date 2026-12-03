import type { ClipboardEvent } from 'react'
import type ReactQuill from 'react-quill-new'
import Delta from 'quill-delta'

type Options = {
  editor?: ReturnType<ReactQuill['getEditor']>
  onPasteFiles?: (files: File[]) => void
  onPasteText?: (text: string) => boolean
}

/** Remove only blank lines at the end of the pasted fragment, before editing the draft. */
function withoutTrailingBlankLines(delta: Delta) {
  const length = delta.length()
  let index = length
  let end = length
  for (const { insert } of [...delta.ops].reverse()) {
    if (typeof insert !== 'string') break
    for (let offset = insert.length - 1; offset >= 0; offset--) {
      index--
      const character = insert[offset]
      if (character === '\n') end = index
      else if (!/^[\t \u00a0\r]$/.test(character)) return end === length ? delta : delta.slice(0, end)
    }
  }
  return end === length ? delta : delta.slice(0, end)
}

export function pasteComposerClipboard(event: ClipboardEvent, { editor, onPasteFiles, onPasteText }: Options) {
  const clipboard = event.clipboardData
  const directFiles = Array.from(clipboard?.files || [])
  // Screenshot tools can expose files through items instead of files.
  const files = directFiles.length ? directFiles : Array.from(clipboard?.items || [])
    .flatMap((item) => item.kind === 'file' ? [item.getAsFile()] : [])
    .filter((file): file is File => file !== null)
  if (files.length && onPasteFiles) {
    event.preventDefault()
    onPasteFiles(files)
    return
  }

  const text = clipboard?.getData('text/plain') || ''
  if (text && onPasteText?.(text)) {
    event.preventDefault()
    return
  }

  const html = clipboard?.getData('text/html') || ''
  if (!editor?.isEnabled() || (!text && !html)) return
  event.preventDefault()
  const selection = editor.getSelection(true)
  if (!selection) return

  // Keep Quill's supported embeds and internal paragraphs, then remove padding
  // carried by either HTML block elements or the plain text representation.
  const fragment = editor.clipboard.convert({ html, text: text.replace(/\r\n?/g, '\n') }, editor.getFormat(selection.index))
  const pasted = withoutTrailingBlankLines(fragment)
  if (!pasted.length()) return
  const replacement = new Delta().retain(selection.index).delete(selection.length).concat(pasted)
  editor.updateContents(replacement, 'user')
  editor.setSelection(selection.index + pasted.length(), 0, 'user')
}
