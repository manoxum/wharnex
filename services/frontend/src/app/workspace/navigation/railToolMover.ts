import { moveWorkspaceTool, saveWorkspaceRailLayout, type WorkspaceRailLayout, type WorkspaceRailSide, type WorkspaceTool } from '../../../lib/workspace/layout/workspaceRailLayout'
import type { Drawer } from '../../../lib/workspace/layout/workspaceDrawer'
export function railToolMover({ layout, scope, setLayout, left, right, onLeft, onRight }: { layout: WorkspaceRailLayout; scope: string; setLayout: (layout: WorkspaceRailLayout) => void; left: Drawer; right: Drawer; onLeft: (drawer: Drawer) => void; onRight: (drawer: Drawer) => void }) {
  return (tool: WorkspaceTool, target: WorkspaceRailSide | 'more', before?: WorkspaceTool, pinned = false) => {
    const source = layout.right.includes(tool) || layout.pinned.right.includes(tool) ? 'right' : 'left'
    setLayout(saveWorkspaceRailLayout(moveWorkspaceTool(layout, tool, target, before, pinned), scope))
    const destination = target === 'more' ? 'left' : target
    if (source === destination || tool === 'terminal' || tool === 'problems' || tool === 'output') return
    if (source === 'left' && left === tool) { onLeft(''); onRight(tool) }
    if (source === 'right' && right === tool) { onRight(''); onLeft(tool) }
  }
}
