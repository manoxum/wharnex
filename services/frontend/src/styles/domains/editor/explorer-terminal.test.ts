import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { tabBarSource, tabButtonSource, terminalTabsSource } from '../../cascade/tabStyles'
import { describe, expect, it } from 'vitest'
import { resourceGroupAppearance } from '../../../components/presentation/tabs'
import codeEditor from '../../../components/editor/canvas/CodeEditor.tsx?raw'
import { css, terminalSource } from '../../cascade/styleRules'

describe('editor explorer terminal visual consolidation', () => {
  it('uses one flat IDE grammar across the three requested core surfaces', () => {
    const explorer = readFileSync(resolve(process.cwd(), 'src/components/agent/explorer/ProjectExplorerTree.tsx'), 'utf8')
    const editorContext = readFileSync(resolve(process.cwd(), 'src/components/editor/canvas/context/EditorContextBar.tsx'), 'utf8')
    expect(css).toContain('/* v1.2.50 — one visual grammar for Editor, Explorer and Terminal.')
    expect(tabBarSource).toContain('min-h-10')
    expect(editorContext).toContain('border-b border-whx-border-soft bg-whx-surface')
    expect(editorContext).toContain('role="toolbar" aria-label={uiText("Ações do ficheiro")}')
    expect(explorer).toContain('agent-project-tree min-h-0 flex-1 overflow-auto bg-whx-bg')
    expect(explorer).toContain('h-[28px]')
    expect(explorer).toContain('border-l-[color:var(--theme-tab-active)]')
    expect(explorer).toContain('bg-whx-selection')
    expect(explorer).toContain('data-selected={selected}')
    expect(tabBarSource).toContain('min-h-10')
    expect(tabBarSource).toContain('overflow-x-auto')
    expect(tabBarSource).toContain('[scrollbar-width:none]')
    expect(terminalTabsSource).toContain('data-selected={tab.id === activeID}')
    expect(resourceGroupAppearance).toContain('data-[selected=true]:border-[color-mix(in_srgb,var(--theme-tab-active)_38%,var(--theme-border))]')
  })

  it('keeps terminal tab editing and actions aligned with desktop IDE chrome', () => {
    expect(tabBarSource).toContain('min-h-10')
    expect(terminalTabsSource).toContain('${resourceGroupAppearance}')
    expect(resourceGroupAppearance).toContain('rounded-lg')
    expect(terminalTabsSource).toContain('max-w-[240px] h-7')
    expect(terminalTabsSource).toContain('min-w-0')
    expect(terminalTabsSource).toContain('max-w-[240px]')
    expect(tabButtonSource).toContain('calc(10.2px*var(--ui-font-scale))')
    expect(css).not.toContain('.terminal-tab-select > span')
    expect(terminalTabsSource).toContain('!h-6 !min-h-0 !w-full !min-w-0')
    expect(terminalTabsSource).toContain('!text-whx-caption !text-whx-text')
  })

  it('keeps native code and terminal canvases in the workbench dark palette', () => {
    const editorTheme = readFileSync(resolve(process.cwd(), 'src/lib/editor/runtime/theme/monacoThemes.ts'), 'utf8')
    expect(editorTheme).toContain("'editor.background': background")
    expect(editorTheme).toContain("scheme === 'light' ? 'vs' : 'vs-dark', palette.background")
    expect(terminalSource).toContain("background: '#101318'")
    expect(codeEditor).toContain('monaco-editor-host !relative !min-h-0 !min-w-0 !flex-1 !overflow-hidden !border-0 !shadow-none')
    expect(terminalSource).toContain('background: palette.background')
    expect(css).toContain('.ide-terminal {\n  border: 0;\n  background: var(--theme-workspace);')
  })
})
