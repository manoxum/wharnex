import type { Drawer } from '../../../../lib/workspace/layout/workspaceDrawer'

export function deskPanelShare(tool: Drawer, companion?: Drawer) {
  switch (tool) {
    case 'tasks': return 0.22
    case 'project': return 0.17
    case 'git': return 0.31
    case 'knowledge': return 0.61
    case 'library': return companion ? 0.31 : 0.44
    case 'cli-accounts': return 0.40
    default: return 0
  }
}

function widthKey(projectPath: string, tool: Drawer) {
  return `wharnex.workbench.tool-width:${projectPath}:${tool}`
}

export function loadDeskPanelWidth(projectPath: string, tool: Drawer) {
  try {
    const width = Number(localStorage.getItem(widthKey(projectPath, tool)))
    return Number.isFinite(width) && width > 0 ? width : undefined
  } catch { return undefined }
}

export function saveDeskPanelWidth(projectPath: string, tool: Drawer, width: number) {
  try { localStorage.setItem(widthKey(projectPath, tool), String(width)) } catch { /* best effort */ }
}
