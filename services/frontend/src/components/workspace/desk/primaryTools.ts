import type { Drawer } from '../../../lib/workspace/layout/workspaceDrawer'

const PRIMARY_TOOLS = new Set<Drawer>(['git', 'archive', 'todo', 'knowledge', 'library', 'cli-accounts', 'agents', 'evolution', 'attention', 'errors', 'database', 'docker', 'ui-testing', 'problems', 'output'])

/** A destination owns the canvas while the underlying editor/chat stays mounted. */
export function isPrimaryDeskTool(tool: Drawer) { return PRIMARY_TOOLS.has(tool) }
