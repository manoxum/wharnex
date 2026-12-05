import { beforeEach, expect, it } from 'vitest'
import { loadWorkspaceRailLayout, moveWorkspaceTool, normalizeWorkspaceRailLayout, saveWorkspaceRailLayout, subscribeWorkspaceRailLayout } from './workspaceRailLayout'
beforeEach(() => localStorage.clear())
const all = (layout: ReturnType<typeof loadWorkspaceRailLayout>) => [...layout.left, ...layout.right, ...layout.pinned.left, ...layout.pinned.right, ...layout.more || []]
it('moves tools in both directions without duplicates and preserves insertion order', () => {
  let layout = loadWorkspaceRailLayout()
  layout = moveWorkspaceTool(layout, 'docker', 'more', 'database')
  expect(layout.left).not.toContain('docker'); expect(layout.more!.indexOf('docker') + 1).toBe(layout.more!.indexOf('database'))
  layout = moveWorkspaceTool(layout, 'docker', 'left', 'git')
  expect(layout.more).not.toContain('docker'); expect(layout.left.indexOf('docker') + 1).toBe(layout.left.indexOf('git'))
  expect(all(layout)).toHaveLength(13); expect(new Set(all(layout)).size).toBe(13)
})
it('retains new user order and pinning across projects and reloads', () => {
  const layout = moveWorkspaceTool(moveWorkspaceTool(loadWorkspaceRailLayout(), 'knowledge', 'right', undefined, true), 'git', 'more')
  saveWorkspaceRailLayout(layout, '/one')
  expect(loadWorkspaceRailLayout('/two')).toEqual(layout)
  expect(loadWorkspaceRailLayout().pinned.right).toEqual(['knowledge'])
})
it('repairs corrupt lists and never exposes operational tools in a navigation destination', () => {
  const layout = normalizeWorkspaceRailLayout({ left: ['git', 'git', 'problems', 'output'], right: ['terminal', 'git'], more: ['docker', 'docker', 'output'], pinned: { left: ['terminal'], right: [] } })
  expect(all(layout)).toHaveLength(13); expect(new Set(all(layout)).size).toBe(13)
  expect(all(layout)).not.toEqual(expect.arrayContaining(['problems', 'output', 'terminal']))
  expect(moveWorkspaceTool(layout, 'terminal', 'more')).toEqual(layout)
  expect(moveWorkspaceTool(layout, 'git', 'left', 'git')).toEqual(layout)
})
it('broadcasts same-window and cross-window customization and releases listeners', () => {
  const updates: unknown[] = [], stop = subscribeWorkspaceRailLayout(layout => updates.push(layout))
  const layout = saveWorkspaceRailLayout(moveWorkspaceTool(loadWorkspaceRailLayout(), 'git', 'more'))
  window.dispatchEvent(new StorageEvent('storage', { key: 'whx.workspace.rail-layout.v10' }))
  expect(updates).toEqual([layout, layout]); stop()
  saveWorkspaceRailLayout(layout); expect(updates).toHaveLength(2)
})
