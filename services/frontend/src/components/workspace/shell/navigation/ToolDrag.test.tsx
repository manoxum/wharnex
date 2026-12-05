import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { WorkspaceNavigation } from './WorkspaceNavigation'
import { loadWorkspaceRailLayout, moveWorkspaceTool, saveWorkspaceRailLayout } from '../../../../lib/workspace/layout/workspaceRailLayout'
import { setLocalePreference } from '../../../../lib/workspace/localization'
beforeEach(() => { localStorage.clear(); setLocalePreference('en') })
function Navigation() {
  const [layout, setLayout] = useState(loadWorkspaceRailLayout)
  return <WorkspaceNavigation side="left" deskLabelsVisible tools={layout.left} moreTools={layout.more} pinnedTools={layout.pinned.left} drawer="" terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={vi.fn()} onMoveTool={(tool, side, before, pinned) => setLayout(saveWorkspaceRailLayout(moveWorkspaceTool(layout, tool, side, before, pinned)))}/>
}
it('drags a primary tool into More and brings it back exactly once', () => {
  render(<Navigation/>)
  const transfer = { effectAllowed: '', dropEffect: '', getData: () => 'docker', setData: vi.fn() }
  fireEvent.dragStart(screen.getByRole('button', { name: 'Docker' }), { dataTransfer: transfer })
  fireEvent.drop(screen.getByRole('button', { name: 'More tools' }), { dataTransfer: transfer })
  expect(loadWorkspaceRailLayout().more).toContain('docker'); expect(screen.queryByRole('button', { name: 'Docker' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'More tools' }))
  const menu = screen.getByRole('dialog', { name: 'More tools' })
  expect(within(menu).getByRole('button', { name: 'Docker' })).toBeTruthy()
  fireEvent.dragStart(within(menu).getByRole('button', { name: 'Docker' }), { dataTransfer: transfer })
  const target = screen.getByRole('button', { name: 'Project Git' })
  expect(fireEvent.dragEnter(target, { dataTransfer: transfer })).toBe(false)
  expect(transfer.dropEffect).toBe('move')
  fireEvent.drop(target, { dataTransfer: transfer })
  expect(loadWorkspaceRailLayout().more).not.toContain('docker')
  expect(loadWorkspaceRailLayout().left.slice(0, 3)).toEqual(['project', 'docker', 'git'])
  expect(screen.getAllByRole('button', { name: 'Docker' })).toHaveLength(1)
})
it('keeps a More drop target when empty and removes duplicated/operational menu entries', () => {
  const { container } = render(<WorkspaceNavigation side="left" deskLabelsVisible tools={['git', 'git', 'problems', 'output', 'terminal']} moreTools={[]} pinnedTools={['problems', 'output', 'terminal']} drawer="" terminalOpen={false} pendingCommitCount={0} savedChatCount={0} onToggle={vi.fn()} onToggleTerminal={vi.fn()} onMoveTool={vi.fn()}/>)
  expect(container.querySelectorAll('[data-workspace-tool]')).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'More tools' })).toBeTruthy()
})
