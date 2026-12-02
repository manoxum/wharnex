import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { ChatItem } from '../../../../types'
import type { ComposerRichEditorHandle } from '../ComposerRichEditor'
import { promptEntries, rememberPrompt, type PromptDraft, type PromptEntry } from './catalog'
import { PromptNavigation } from './navigation'

export function usePromptHistory(options: {
  scope: string; items: ChatItem[]; editor: () => ComposerRichEditorHandle | null
  snapshot: () => PromptDraft; restore: (draft: PromptDraft) => void; onError: (error: string) => void
}) {
  const state = useRef({ scope: options.scope, navigation: new PromptNavigation(), revision: 0,
    entries: undefined as PromptEntry[] | undefined, draft: undefined as PromptDraft | undefined,
    committed: undefined as number | undefined })
  const current = state.current
  if (current.scope !== options.scope) {
    current.scope = options.scope; current.revision++; current.navigation.reset()
    current.entries = undefined; current.draft = undefined; current.committed = undefined
  }
  useEffect(() => () => { state.current.revision++ }, [])

  function cancel() {
    current.revision++; current.navigation.reset(); current.entries = undefined
    current.draft = undefined; current.committed = undefined
  }

  function keyDown(event: KeyboardEvent) {
    const editor = options.editor()?.getEditor()
    const selection = editor?.getSelection()
    const bounds = selection && editor?.getBounds(selection.index)
    const first = editor?.getBounds(0)
    const last = editor?.getBounds(Math.max(0, editor.getLength() - 1))
    const entries = current.entries || promptEntries(options.scope, options.items)
    const previous = current.navigation.index
    const index = current.navigation.move({
      key: event.key, repeat: event.repeat,
      modified: event.altKey || event.ctrlKey || event.metaKey || event.shiftKey,
      composing: event.nativeEvent.isComposing,
      firstLine: Boolean(selection?.length === 0 && bounds && first && Math.abs(bounds.top - first.top) < 1),
      lastLine: Boolean(selection?.length === 0 && bounds && last && Math.abs(bounds.top - last.top) < 1),
      now: performance.now(),
    }, entries.length)
    if (index === undefined) {
      current.revision++
      if (current.entries) current.navigation.index = current.committed
      return false
    }
    event.preventDefault(); event.stopPropagation()
    if (!current.entries) { current.entries = entries; current.draft = options.snapshot() }
    if (index === previous) return true
    const revision = ++current.revision
    const draft = current.draft!
    void (index === entries.length ? Promise.resolve(draft) : entries[index].load()).then((value) => {
      if (revision !== current.revision) return
      options.restore({ ...value, caret: index === entries.length ? draft.caret : event.key === 'ArrowUp' ? 0 : value.text.length })
      options.onError('')
      current.committed = index
      if (index === entries.length) cancel()
    }).catch((error: unknown) => {
      if (revision !== current.revision) return
      current.navigation.index = current.committed
      options.onError(error instanceof Error ? error.message : 'Não foi possível recuperar este prompt.')
      if (current.committed === undefined) cancel()
    })
    return true
  }

  return {
    keyDown, cancel,
    edited: () => { if (current.entries) cancel(); else current.revision++ },
    remember: (draft: PromptDraft) => { rememberPrompt(options.scope, draft, options.items); cancel() },
  }
}
