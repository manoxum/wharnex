import type * as Monaco from 'monaco-editor'
const EDITOR_VIEW_STATE_PREFIX = 'whx.editor.view-state.v1:'

function editorViewStateKey(scope: string, path: string) { return `${EDITOR_VIEW_STATE_PREFIX}${scope}:${path}` }

export function persistEditorViewState(scope: string, path: string, state: Monaco.editor.ICodeEditorViewState | null) {
  if (!scope || !state) return
  try { localStorage.setItem(editorViewStateKey(scope, path), JSON.stringify(state)) } catch { /* storage quota is best-effort */ }
}

export function loadEditorViewState(scope: string, path: string): Monaco.editor.ICodeEditorViewState | null {
  if (!scope) return null
  try { return JSON.parse(localStorage.getItem(editorViewStateKey(scope, path)) || 'null') as Monaco.editor.ICodeEditorViewState | null }
  catch { return null }
}

