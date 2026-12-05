import type { ContextInventoryEntry } from '../../../../types'

export type SortKey = 'name' | 'type' | 'size' | 'created' | 'modified'
export type Direction = 'asc' | 'desc'
export type ContextSelection = { path: string; kind: string; action: 'include' | 'exclude' }

export type InventoryItem = ContextInventoryEntry & { includedFiles?: number; excludedItems?: number }

export function buildFolders(entries: ContextInventoryEntry[]): InventoryItem[] {
  const folders = new Map<string, InventoryItem>()
  const ensure = (path: string) => {
    let folder = folders.get(path)
    if (!folder) {
      folder = { path, kind: 'directory', status: 'excluded', size: 0, configurable: false, includedFiles: 0, excludedItems: 0 }
      folders.set(path, folder)
    }
    return folder
  }
  for (const entry of entries) {
    const segments = entry.path.split('/').filter(Boolean)
    const folderCount = entry.kind === 'directory' ? segments.length : segments.length - 1
    for (let index = 1; index <= folderCount; index += 1) {
      const folder = ensure(segments.slice(0, index).join('/'))
      if (entry.status === 'included') { folder.includedFiles = (folder.includedFiles || 0) + 1; folder.size = (folder.size || 0) + (entry.size || 0) }
      else { folder.excludedItems = (folder.excludedItems || 0) + 1 }
      folder.configurable = folder.configurable || entry.configurable !== false || entry.status === 'included'
      folder.created_at = earlierDate(folder.created_at, entry.created_at)
      folder.modified_at = laterDate(folder.modified_at, entry.modified_at)
      if (entry.path === folder.path) { folder.reason = entry.reason; folder.rule = entry.rule; folder.configurable = entry.configurable !== false }
    }
  }
  return Array.from(folders.values()).map((folder) => ({ ...folder, status: folder.includedFiles && folder.excludedItems ? 'partial' : folder.includedFiles ? 'included' : 'excluded' }))
}

export function compareItems(left: InventoryItem, right: InventoryItem, key: SortKey, direction: Direction) {
  const sign = direction === 'asc' ? 1 : -1
  let value = 0
  if (key === 'size') value = (left.size || 0) - (right.size || 0)
  else if (key === 'created') value = dateValue(left.created_at) - dateValue(right.created_at)
  else if (key === 'modified') value = dateValue(left.modified_at) - dateValue(right.modified_at)
  else if (key === 'type') value = itemType(left).localeCompare(itemType(right), 'pt')
  else value = left.path.localeCompare(right.path, 'pt', { sensitivity: 'base' })
  return value === 0 ? left.path.localeCompare(right.path, 'pt', { sensitivity: 'base' }) : value * sign
}

export function itemType(entry: InventoryItem) { if (entry.kind === 'directory') return 'Pasta'; const name = entry.path.split('/').pop() || ''; const dot = name.lastIndexOf('.'); return dot > 0 ? name.slice(dot + 1).toUpperCase() : 'Ficheiro' }
function dateValue(value?: string) { return value ? new Date(value).getTime() || 0 : 0 }
function earlierDate(current?: string, next?: string) { if (!current) return next; if (!next) return current; return dateValue(next) < dateValue(current) ? next : current }
function laterDate(current?: string, next?: string) { if (!current) return next; if (!next) return current; return dateValue(next) > dateValue(current) ? next : current }
