import { resetLegacyNavigation } from './navigationReset'
export type WorkspaceRailSide = 'left' | 'right'
export type WorkspaceTool = 'archive' | 'todo' | 'project' | 'library' | 'knowledge' | 'git' | 'agents' | 'cli-accounts' | 'tasks' | 'errors' | 'evolution' | 'problems' | 'output' | 'terminal' | 'database' | 'docker' | 'ui-testing'
export type WorkspaceRailLayout = Record<WorkspaceRailSide, WorkspaceTool[]> & { pinned: Record<WorkspaceRailSide, WorkspaceTool[]>; more?: WorkspaceTool[] }

// Deliberately do not import any previous layout: the operator requested a one-time reset.
const STORAGE_KEY = 'whx.workspace.rail-layout.v10'
const LAYOUT_CHANGED_EVENT = 'wharnex:workspace-rail-layout-changed'
const PRIMARY: WorkspaceTool[] = ['project', 'git', 'tasks', 'knowledge', 'library', 'cli-accounts', 'docker']
const MORE: WorkspaceTool[] = ['archive', 'todo', 'agents', 'evolution', 'ui-testing', 'database']
const NAVIGATION_TOOLS = [...PRIMARY, ...MORE]
export const WORKBENCH_NAVIGATION_LAYOUT: WorkspaceRailLayout = { left: PRIMARY, right: [], pinned: { left: [], right: [] }, more: MORE }
export const DEFAULT_WORKSPACE_RAIL_LAYOUT = WORKBENCH_NAVIGATION_LAYOUT

export function loadWorkspaceRailLayout(scope = ''): WorkspaceRailLayout {
  void scope
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) return normalizeWorkspaceRailLayout(JSON.parse(raw)) } catch { /* replace only invalid navigation state */ }
  resetLegacyNavigation()
  const layout = normalizeWorkspaceRailLayout(WORKBENCH_NAVIGATION_LAYOUT)
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(layout)) } catch { /* storage may be unavailable */ }
  return layout
}
export function saveWorkspaceRailLayout(layout: WorkspaceRailLayout, scope = '') {
  void scope
  const normalized = normalizeWorkspaceRailLayout(layout)
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized)) } catch { /* best effort */ }
  window.dispatchEvent(new CustomEvent<WorkspaceRailLayout>(LAYOUT_CHANGED_EVENT, { detail: normalized }))
  return normalized
}
export function subscribeWorkspaceRailLayout(listener: (layout: WorkspaceRailLayout) => void) {
  const storage = (event: StorageEvent) => { if (event.key === STORAGE_KEY || event.key === null) listener(loadWorkspaceRailLayout()) }
  const local = (event: Event) => listener(normalizeWorkspaceRailLayout((event as CustomEvent<WorkspaceRailLayout>).detail))
  window.addEventListener('storage', storage); window.addEventListener(LAYOUT_CHANGED_EVENT, local)
  return () => { window.removeEventListener('storage', storage); window.removeEventListener(LAYOUT_CHANGED_EVENT, local) }
}
export function normalizeWorkspaceRailLayout(value: Partial<WorkspaceRailLayout>): WorkspaceRailLayout {
  const seen = new Set<WorkspaceTool>()
  const list = (items: unknown): WorkspaceTool[] => Array.isArray(items) ? items.filter((item): item is WorkspaceTool => {
    if (!NAVIGATION_TOOLS.includes(item as WorkspaceTool) || seen.has(item as WorkspaceTool)) return false
    seen.add(item as WorkspaceTool); return true
  }) : []
  const left = list(value.left), right = list(value.right)
  const pinned = { left: list(value.pinned?.left), right: list(value.pinned?.right) }
  const more = list(value.more)
  for (const tool of NAVIGATION_TOOLS) { if (!seen.has(tool)) { (PRIMARY.includes(tool) ? left : more).push(tool); seen.add(tool) } }
  return { left, right, pinned, more }
}
export function moveWorkspaceTool(layout: WorkspaceRailLayout, tool: WorkspaceTool, side: WorkspaceRailSide | 'more', before?: WorkspaceTool, pinned = false): WorkspaceRailLayout {
  const next = normalizeWorkspaceRailLayout(layout)
  if (!NAVIGATION_TOOLS.includes(tool)) return next
  const source = side === 'more' ? next.more! : pinned ? next.pinned[side] : next[side]
  if (tool === before && source.includes(tool)) return next
  next.left = next.left.filter(item => item !== tool); next.right = next.right.filter(item => item !== tool)
  next.pinned.left = next.pinned.left.filter(item => item !== tool); next.pinned.right = next.pinned.right.filter(item => item !== tool)
  next.more = next.more!.filter(item => item !== tool)
  const target = side === 'more' ? next.more : pinned ? next.pinned[side] : next[side]
  const index = before ? target.indexOf(before) : -1
  target.splice(index >= 0 ? index : target.length, 0, tool)
  return next
}
