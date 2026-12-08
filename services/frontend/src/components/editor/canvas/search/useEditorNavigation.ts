import { useEffect, useRef, useState, type RefObject } from 'react'
import { monaco } from '../../../../lib/editor/runtime/monaco'
import type { EditorSearchMode } from '../EditorSearchPalette'

export function useEditorNavigation({ active, sessionId, workspace, openPath, openNonce, openLocation, onOpen, onOpenAt }: {
  active: boolean; sessionId: string; workspace: RefObject<HTMLElement | null>
  openPath?: string; openNonce: number; openLocation?: { line: number; column: number }
  onOpen: (path: string) => Promise<void>; onOpenAt: (path: string, line?: number, column?: number) => Promise<void>
}) {
  const [search, setSearch] = useState<{ mode: EditorSearchMode; query?: string }>()
  const lastShiftAt = useRef(-Infinity)
  useEffect(() => { setSearch(undefined) }, [sessionId])
  useEffect(() => {
    if (!active) return
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
        const scope = event.target instanceof Element ? event.target.closest('.editor-workspace') : null
        if (scope && scope !== workspace.current) return
        event.preventDefault()
        event.stopImmediatePropagation()
        if (search?.mode === 'project') return
        const editor = monaco?.editor.getEditors().find((instance) => {
          const node = instance.getDomNode()
          return node && workspace.current?.contains(node) && instance.hasTextFocus()
        })
        const selection = editor?.getSelection()
        const query = selection && !selection.isEmpty() ? editor?.getModel()?.getValueInRange(selection) : undefined
        setSearch({ mode: 'project', query })
        return
      }
      if (event.key !== 'Shift' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || search) return
      const now = performance.now()
      if (now - lastShiftAt.current <= 360) { event.preventDefault(); setSearch({ mode: 'files' }); lastShiftAt.current = -Infinity }
      else lastShiftAt.current = now
    }
    window.addEventListener('keydown', shortcut, true)
    return () => window.removeEventListener('keydown', shortcut, true)
  }, [active, search, workspace])
  useEffect(() => {
    const reveal = (event: Event) => { const problem = (event as CustomEvent<{ path: string; line: number; column: number }>).detail; if (problem?.path) void onOpenAt(problem.path, problem.line, problem.column) }
    window.addEventListener('wharnex:open-code-problem', reveal)
    return () => window.removeEventListener('wharnex:open-code-problem', reveal)
  }, [onOpenAt])
  useEffect(() => {
    if (!openPath || !openNonce) return
    if (openLocation) void onOpenAt(openPath, openLocation.line, openLocation.column)
    else void onOpen(openPath)
    // Only an explicit navigation request reopens a document. The callbacks
    // intentionally read the latest documents without retriggering on edits.
  }, [openPath, openNonce])
  return { search, setSearch }
}
