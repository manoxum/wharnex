import { useEffect, useState } from 'react'
import type { WorkspaceMode } from '../../../types'
import type { Drawer } from '../../../lib/workspace/layout/workspaceDrawer'
import type { WorkspaceRailSide } from '../../../lib/workspace/layout/workspaceRailLayout'
import { selectDeskMode, selectDeskTool } from './navigation'

type Props = {
  mode: WorkspaceMode; left: Drawer; right: Drawer
  onMode: (mode: WorkspaceMode) => void; onLeft: (tool: Drawer) => void; onRight: (tool: Drawer) => void
  onRevealTools: () => void
}

/** One navigation destination owns the canvas; resident editors and chats stay mounted. */
export function useDeskNavigation({ mode, left, right, onMode, onLeft, onRight, onRevealTools }: Props) {
  const [primaryDestination, setPrimaryDestination] = useState(true)
  const [taskDestination, setTaskDestination] = useState(false)
  useEffect(() => { if (!taskDestination && mode === 'agent' && left === 'tasks') onLeft('') }, [taskDestination, mode, left, onLeft])
  const taskCanvas = taskDestination && mode === 'agent' && (left === 'tasks' || right === 'tasks')
  const apply = (next: { mode: WorkspaceMode; left: Drawer; right: Drawer }) => {
    onMode(next.mode); onLeft(next.left); onRight(next.right)
  }
  const showWorkbenchMode = (next: WorkspaceMode) => {
    setTaskDestination(false)
    setPrimaryDestination(false)
    apply(selectDeskMode({ mode, left, right }, next))
  }
  const showWorkbenchTool = (tool: Exclude<Drawer, ''>, side: WorkspaceRailSide, toggle = false) => {
    onRevealTools()
    setPrimaryDestination(true)
    const enterTasks = tool === 'tasks' && !taskCanvas
    const next = selectDeskTool({ mode, left, right }, tool, side, enterTasks ? false : toggle)
    setTaskDestination(tool === 'tasks' && (next.left === 'tasks' || next.right === 'tasks'))
    apply(next)
  }
  const showNavigationMode = (next: WorkspaceMode) => {
    if (next !== 'agent') return showWorkbenchMode(next)
    onRevealTools(); setTaskDestination(false); setPrimaryDestination(false)
    apply({ mode: 'agent', left: '', right: '' })
  }
  const railNavigation = { onWorkspaceMode: showNavigationMode, workspaceMode: (left && left !== 'project') || (right && right !== 'project') ? undefined : mode }
  return { railNavigation, primaryDestination, taskCanvas, showWorkbenchMode, showWorkbenchTool, leaveTaskCanvas: () => { setTaskDestination(false); setPrimaryDestination(false) } }
}
