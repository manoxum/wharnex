import type { FileEntry } from '../../../../types'
import { request } from '../apiRequest'

export function listFiles(id: string, visible: readonly string[] = []) {
  const query = new URLSearchParams()
  visible.forEach(name => query.append('show', name))
  const suffix = query.size ? `?${query}` : ''
  return request<{ files: FileEntry[]; truncated?: boolean }>(`/api/sessions/${id}/files${suffix}`)
}
