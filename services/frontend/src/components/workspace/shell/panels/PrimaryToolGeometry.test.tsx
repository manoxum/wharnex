import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WorkspaceSideRail, type WorkspaceSideRailProps } from '../WorkspaceSideRail'

vi.mock('../layout', async original => ({ ...await original<object>(), useSupportingPanel: () => ({ root: { current: null }, width: 280, overlay: true }) }))
vi.mock('./index', async original => ({ ...await original<object>(), WorkspaceDrawerContent: () => <p>Current tool</p>, ManagedPanelChrome: ({ children }: { children: React.ReactNode }) => children, PanelOptions: () => null }))

it.each(['tasks', 'git', 'library', 'project'] as const)('keeps the %s canvas distinct from supporting overlays in a compact window', drawer => {
  const props = {
    session: { id: 'test', project_path: '/work', state: 'ready', context: { manifest: { sha256: 'fixture' } } }, drawer, onDrawer: vi.fn(), onNavigate: vi.fn(),
    tools: [], pinnedTools: [], chats: [], archivedChats: [], activeChatId: '', activeEvents: [], attentionItems: [], executionFIFO: [],
    activeExecutionCount: 0, onOpenAttention: vi.fn(), onAttentionAction: vi.fn(), onRestoreChat: vi.fn(), onDeleteArchivedChat: vi.fn(), onOpenFile: vi.fn(), onError: vi.fn(), terminalOpen: false, onToggleTerminal: vi.fn(), busy: false,
  } as unknown as WorkspaceSideRailProps
  const view = render(<WorkspaceSideRail {...props}/>)
  const expected = String(drawer === 'project')
  expect(view.container.querySelector('[data-panel-tool]')?.getAttribute('data-panel-overlay')).toBe(expected)
  expect(view.container.querySelector('.workspace-drawer-backdrop')?.getAttribute('data-panel-overlay')).toBe(expected)
})
