import terminalActionsSource from '../../../../components/terminal/workspace/chrome/TerminalSurfaceActions.tsx?raw'
import sharedHeaderSource from '../../../../components/presentation/workbench/content.tsx?raw'
import dockerHeaderSource from '../../../../components/docker/services/presentation/DockerPanelHeader.tsx?raw'
import libraryHeaderSource from '../../../../components/artifacts/explorer/library/ArtifactLibraryHeader.tsx?raw'
import databaseSource from '../../../../components/database/browser/DatabaseExplorerPanel.tsx?raw'
import { tabBarSource, tabButtonSource, terminalTabsSource } from '../../../cascade/tabStyles'
import { describe, expect, it } from 'vitest'
import explorerTreeSource from '../../../../components/agent/explorer/ProjectExplorerTree.tsx?raw'
import statusBarSource from '../../../../components/workspace/shell/WorkbenchStatusBar.tsx?raw'
import navigationSource from '../../../../components/workspace/shell/navigation/WorkspaceNavigation.tsx?raw'
import { css, lastRule } from '../../../cascade/styleRules'

describe('premium optical refinement', () => {
  it('separates icon optics from hit areas across rails, Explorer and tool windows', () => {
    expect(css).toContain('/* v1.2.53 — premium optical refinement')
    expect(css).toContain('--icon-sm: 16px')
    expect(lastRule('.workspace-main-row > .agent-activity-bar')).toContain('width: 44px')
    expect(lastRule('.workspace-main-row > .agent-activity-bar button')).toContain('width: 35px')
    expect(lastRule('.workspace-main-row > .agent-activity-bar button')).toContain('height: 36px')
    // Icon optics and hit area are separate: the rail buttons are `size-9` hit areas holding 21px icons, set in the component.
    expect(navigationSource).toContain('size={21}')
    expect(navigationSource).toContain('size-9')
    // Pinning is marked by data attributes and a decorative drop target in the component, not by extra pseudo-element rules.
    expect(navigationSource).toContain('data-pinned={String(pinned)}')
    expect(navigationSource).toContain('workspace-rail-pinned mt-auto flex w-full shrink-0')
    expect(navigationSource).toContain('border-t border-whx-border-soft pt-2')
    expect(navigationSource).toContain('onDrop={(event) => drop(event, undefined, true)}')
    // The tree chevron is a fixed 16px hit box around a 14px icon, and the status bar takes the caption scale; both are utilities in their components.
    expect(explorerTreeSource).toContain('grid size-4 shrink-0 place-items-center')
    expect(explorerTreeSource).toContain('<Icon name="chevron" size={14}/>')
    expect(statusBarSource).toContain('workbench-status-bar flex min-w-0 items-center')
    expect(statusBarSource).toContain('h-7 flex-1 justify-end')
    expect(statusBarSource).toContain('min-h-7 shrink-0 flex-wrap')
    expect(statusBarSource).toContain('text-whx-caption')
  })

  it('keeps Terminal frequent actions visible while rare actions use one compact overflow', () => {
    expect(terminalTabsSource).toContain('size-[var(--toolbar-hit)]')
    expect(terminalActionsSource).toContain('ControlPopover label="Mais ações do terminal"')
    expect(terminalActionsSource).toContain('[&>button]:min-h-9')
    expect(tabBarSource).toContain('overflow-x-auto')
    expect(tabBarSource).toContain('[scrollbar-width:none]')
  })

  it('uses the same optical hierarchy for Docker, Library and Database Studio', () => {
    expect(dockerHeaderSource).toContain('<PanelHeader')
    expect(libraryHeaderSource).toContain('<PanelHeader')
    expect(databaseSource).toContain('<PanelHeader')
    expect(sharedHeaderSource).toContain('flex min-h-9 shrink-0 items-center justify-end border-b border-whx-border-soft bg-whx-surface')
    expect(sharedHeaderSource).toContain('<h2 className="sr-only">{heading}</h2>')
    expect(sharedHeaderSource).toContain('target && controls && createPortal(controls, target)')
    expect(tabButtonSource).toContain('text-whx-label!')
  })
})
