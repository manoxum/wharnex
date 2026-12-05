import type { ManagedArtifact } from '../../../../../types'
export type SortMode = 'newest' | 'oldest' | 'name-asc' | 'name-desc' | 'size-desc' | 'size-asc'
export type ViewMode = 'cards' | 'table'
export type DirectionFilter = 'all' | 'input' | 'output'
export type LibraryMode = 'library' | 'bundles'
export type TimeWindow = 'all' | '24h' | '7d' | '30d' | '90d' | 'custom'
export type PageSize = 20 | 50 | 100 | 'all'

export function parsePageSize(value: string): PageSize { return value === 'all' ? 'all' : Number(value) as 20 | 50 | 100 }

export function matchesTimeWindow(createdAt: string, window: TimeWindow, from: string, to: string) {
  if (window === 'all') return true
  const created = new Date(createdAt).getTime()
  if (!Number.isFinite(created)) return false
  if (window === 'custom') {
    const start = from ? new Date(`${from}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY
    const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY
    return created >= start && created <= end
  }
  const durations: Record<Exclude<TimeWindow, 'all' | 'custom'>, number> = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30, '90d': 24 * 90 }
  return created >= Date.now() - durations[window] * 60 * 60 * 1000
}

export function artifactKey(item: ManagedArtifact) { return `${item.session_id}:${item.artifact.id}` }

export function searchableArtifactText(item: ManagedArtifact) {
  return [item.artifact.name, item.artifact.kind, item.artifact.request_id,
    item.artifact.sha256, item.project_path, item.chat_id]
    .filter(Boolean).join(' ').toLocaleLowerCase('pt')
}

export function compareArtifacts(left: ManagedArtifact, right: ManagedArtifact, mode: SortMode) {
  const a = left.artifact
  const b = right.artifact
  if (mode === 'oldest') return Date.parse(a.created_at) - Date.parse(b.created_at)
  if (mode === 'name-asc') return a.name.localeCompare(b.name, 'pt')
  if (mode === 'name-desc') return b.name.localeCompare(a.name, 'pt')
  if (mode === 'size-desc') return b.size - a.size
  if (mode === 'size-asc') return a.size - b.size
  return Date.parse(b.created_at) - Date.parse(a.created_at)
}

export function messageOf(error: unknown) { return error instanceof Error ? error.message : String(error) }

export async function fileBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}
