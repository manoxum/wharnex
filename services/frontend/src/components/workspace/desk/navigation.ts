import type { WorkspaceMode } from '../../../types'
import type { Drawer } from '../../../lib/workspace/layout/workspaceDrawer'
import type { WorkspaceRailSide } from '../../../lib/workspace/layout/workspaceRailLayout'

export type DeskSelection = { mode: WorkspaceMode; left: Drawer; right: Drawer }
type Tool = Exclude<Drawer, ''>

export function selectDeskTool(current: DeskSelection, tool: Tool, side: WorkspaceRailSide, toggle: boolean): DeskSelection {
  if (toggle && (current.left === tool || current.right === tool)) return { ...current, left: '', right: '' }
  const mode = tool === 'project' || tool === 'git' ? 'editor' : tool === 'tasks' || tool === 'knowledge' || tool === 'cli-accounts' ? 'agent' : current.mode
  const destination = tool === 'library' ? 'right' : ['project', 'git', 'tasks', 'knowledge', 'cli-accounts'].includes(tool) ? 'left' : side
  return { mode, left: destination === 'left' ? tool : '', right: destination === 'right' ? tool : '' }
}

export function selectDeskMode(current: DeskSelection, mode: WorkspaceMode): DeskSelection {
  return { ...current, mode, left: mode === 'editor' ? 'project' : '', right: '' }
}
