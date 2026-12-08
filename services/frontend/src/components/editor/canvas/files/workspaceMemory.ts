import type { WorkspaceFile } from '../../../../types'

type EditorDocument = WorkspaceFile & { draft: string }

const EDITOR_WORKSPACE_MEMORY_PREFIX = 'whx.editor.workspace.v1:'
const MAX_PERSISTED_EDITOR_DRAFT = 512 * 1024

type EditorWorkspaceMemory = { activePath: string; documents: Array<{ path: string; draft: string; sha256: string }> }

export function loadEditorWorkspaceMemory(projectPath: string): EditorWorkspaceMemory {
  try {
    const parsed = JSON.parse(localStorage.getItem(`${EDITOR_WORKSPACE_MEMORY_PREFIX}${projectPath}`) || '{}')
    const documents = Array.isArray(parsed?.documents) ? parsed.documents.slice(0, 24).flatMap((value: unknown) => {
      if (!value || typeof value !== 'object') return []
      const item = value as Record<string, unknown>
      const path = String(item.path || '').trim()
      if (!path) return []
      return [{ path: path.slice(0, 4096), draft: String(item.draft || '').slice(-MAX_PERSISTED_EDITOR_DRAFT), sha256: String(item.sha256 || '').slice(0, 128) }]
    }) : []
    return { activePath: String(parsed?.activePath || ''), documents }
  } catch { return { activePath: '', documents: [] } }
}

export function saveEditorWorkspaceMemory(projectPath: string, documents: EditorDocument[], activePath: string) {
  try {
    const persisted = documents.slice(0, 24).map((document) => ({ path: document.path, draft: document.draft.slice(-MAX_PERSISTED_EDITOR_DRAFT), sha256: document.sha256 }))
    localStorage.setItem(`${EDITOR_WORKSPACE_MEMORY_PREFIX}${projectPath}`, JSON.stringify({ version: 1, activePath, documents: persisted }))
  } catch { /* storage quota is best-effort */ }
}
