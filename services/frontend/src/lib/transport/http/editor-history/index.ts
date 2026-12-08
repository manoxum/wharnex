import { request } from '../apiRequest'

export type EditorVersion = { id: string; saved_at: string }
type VersionPage = { versions: EditorVersion[]; next?: string }
type HistorySettings = { retention_days: number }

function historyPath(sessionId: string, path: string, parameters: Record<string, string> = {}) {
  return `/api/sessions/${encodeURIComponent(sessionId)}/file/history?${new URLSearchParams({ path, ...parameters })}`
}

export const editorHistoryApi = {
  list: (sessionId: string, path: string, before = '') => request<VersionPage>(historyPath(sessionId, path, { before })),
  read: (sessionId: string, path: string, version: string) => request<{ content: string }>(historyPath(sessionId, path, { version })),
  settings: () => request<HistorySettings>('/api/settings/editor-history'),
  saveSettings: (days: number) => request<HistorySettings>('/api/settings/editor-history', {
    method: 'PUT', body: JSON.stringify({ retention_days: days }),
  }),
}
