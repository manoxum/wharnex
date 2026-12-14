import type { ClipboardEvent, RefObject } from 'react'
import Delta from 'quill-delta'
import type { ComposerRichEditorHandle } from '../ComposerRichEditor'
import { directivesToDelta } from '../../../../lib/chat/composer/composerRichText'
import { decodeComposerTransfer, encodeComposerTransfer, mergeComposerTransfer, portableComposerTransfer } from './transfer'
import { readComposerClipboard, writeComposerClipboard } from './systemClipboard'

type Options = {
  text: string; files: File[]; promptIndex: number; attachmentsEnabled: boolean; disabled: boolean
  editor: RefObject<ComposerRichEditorHandle | null>
  persist: (files: File[]) => void; error: (message: string) => void
  resolve: (text: string, files: File[]) => Promise<File[]>
}

export function useComposerTransfer(options: Options) {
  async function copy() {
    try {
      const transfer = await portableComposerTransfer(options.text, options.files, options.resolve)
      await writeComposerClipboard(await encodeComposerTransfer(transfer.text, transfer.files), options.text)
      options.error('')
    } catch (error) { options.error(error instanceof Error ? error.message : 'Não foi possível copiar o composer.') }
  }

  function paste(event: ClipboardEvent) {
    let value: string
    try { value = readComposerClipboard(event.clipboardData) } catch (error) {
      event.preventDefault(); event.stopPropagation()
      options.error(error instanceof Error ? error.message : 'Não foi possível ler a cópia.')
      return
    }
    if (!value.startsWith('WHARNEX_COMPOSER_V1\n')) return
    event.preventDefault()
    event.stopPropagation()
    const editor = options.editor.current?.getEditor()
    if (!editor?.isEnabled() || options.disabled) return
    try {
      const transfer = decodeComposerTransfer(value)
      if (!transfer) return
      if (transfer.files.length && !options.attachmentsEnabled) throw new Error('Este chat não permite anexos.')
      const merged = mergeComposerTransfer(transfer, options.files, options.promptIndex)
      const selection = editor.getSelection(true)
      if (!selection) return
      const document = new Delta(directivesToDelta(merged.text).ops)
      const fragment = document.slice(0, document.length() - 1)
      options.persist(merged.files)
      editor.updateContents(new Delta().retain(selection.index).delete(selection.length).concat(fragment), 'user')
      editor.setSelection(selection.index + fragment.length(), 0, 'user')
      options.error('')
    } catch (error) { options.error(error instanceof Error ? error.message : 'Não foi possível colar o composer.') }
  }
  return { copy, paste }
}
