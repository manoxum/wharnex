import { useState } from 'react'
import type { WorkspaceMode } from '../../../../types'
import type { Drawer } from '../../../../lib/workspace/layout/workspaceDrawer'
import { isPrimaryDeskTool } from '../primaryTools'

/** One resident conversation follows the operator between project destinations. */
export function useWorkbenchAssistant(mode: WorkspaceMode, left: Drawer, right: Drawer, focus: boolean, zen: boolean, split = false) {
  const [visible, setVisible] = useState(true)
  const selected = [left,right].find(tool => isPrimaryDeskTool(tool) || tool === 'tasks') || ''
  const allowed = !focus && !zen && !split
  const compact = mode === 'editor' || Boolean(selected) && allowed
  return { visible, allowed, compact, tool:selected, engineMode:compact ? 'editor' : mode, toggle:() => setVisible(current => !current) }
}
