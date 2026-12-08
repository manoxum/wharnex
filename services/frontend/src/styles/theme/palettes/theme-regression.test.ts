import contextInspectorSource from '../../../components/editor/inspector/ContextInspector.tsx?raw'
import dialogStyleSource from '../../../lib/desktop/bridge/dialogs/dialogStyle.ts?raw'
import appearanceChoicesSource from '../../../components/workspace/shell/appearance/AppearanceChoices.tsx?raw'
import settingsFrameSource from '../../../components/project/settings/navigation/SettingsFrame.tsx?raw'
import settingsPageSource from '../../../components/project/settings/presentation/SettingsPage.tsx?raw'
import connectionSettingsSource from '../../../components/project/settings/connections/ConnectionSettingsFrame.tsx?raw'
import { tabButtonSource, projectChromeSource } from '../../cascade/tabStyles'
import { resourceGroupAppearance } from '../../../components/presentation/tabs'
import chatChrome from '../../../components/chat/navigation/chatTabChrome.ts?raw'
import editorChrome from '../../../components/editor/canvas/editorTabChrome.ts?raw'
import { describe, expect, it } from 'vitest'
import { readStyleSource } from '../../cascade/readStyleSource'

const theme = readStyleSource('styles/theme/theme.css')
const lightBundleTones = readStyleSource('styles/domains/chat/composer-workbench.css')

describe('complete colour themes', () => {
  it('defines explicit palettes and component coverage for both modes', () => {
    expect(theme).toContain(":root[data-theme='light']")
    expect(theme).toContain(":root[data-theme='dark']")

    for (const surface of [
      '.bootstrap-shell', '.workspace-topbar', '.agent-workspace', '.chat-panel',
      '.composer', '.inspector-panel', '.file-explorer',
      '.ide-terminal', '[data-workbench-settings]',
    ]) expect(theme).toContain(surface)
    expect(dialogStyleSource).toContain('!bg-whx-surface')
    expect(dialogStyleSource).toContain('!text-whx-text')
  })

  it('sets the native form-control color scheme with the active theme', () => {
    expect(theme).toMatch(/:root,\s*:root\[data-theme='light'\]\s*\{[\s\S]*?color-scheme:\s*light;/)
    expect(theme).toMatch(/:root\[data-theme='dark'\]\s*\{[\s\S]*?color-scheme:\s*dark;/)
    expect(theme).toContain('input, textarea, select { color-scheme: inherit; }')
  })

  it('keeps shared panel searches seamless in both themes', () => {
    expect(theme).toContain(":root[data-theme='light'] .panel-search-field input { border-color: transparent; background: transparent; color: var(--theme-text); }")
    expect(theme).toContain(":root[data-theme='dark'] .panel-search-field { border-color: #3b3b3b; background: #202020; color: #adadad; }")
    expect(theme).toContain(":root[data-theme='dark'] .panel-search-field input { border-color: transparent; background: transparent; color: #ececec; }")
  })

  it('keeps the effort selector integrated with the dark composer chrome', () => {
    expect(theme).toContain(":root[data-theme='dark'] .composer-effort-picker {")
    expect(theme).toContain(":root[data-theme='dark'] .composer-effort-picker select {")
    expect(theme).toContain("background: #292929; color: #e0e6dc;")
  })

  it('calibrates security and execution meanings independently in dark mode', () => {
    expect(theme).toContain("[data-theme='dark'] .composer-round-action.mode-protected.selected")
    expect(theme).toContain("[data-theme='dark'] .composer-round-action.mode-unprotected.selected")
    expect(theme).toContain("[data-theme='dark'] .composer-round-action.mode-manual.selected")
    expect(theme).toContain("[data-theme='dark'] .composer-round-action.mode-auto.selected")
    expect(theme).toContain("[data-theme='dark'] .composer-round-action.mode-auto-approve.selected")
  })

  it('keeps the dark palette neutral and overrides status notices with sufficient contrast', () => {
    expect(theme).toContain('--app-bg: #121212')
    expect(theme).toContain('--theme-surface: #1a1a1a')
    expect(theme).toContain('--theme-text: #edf1e9')
    expect(theme).toContain("[data-theme='dark'] .chat-notice.notice-status.notice-wharness:has(.message-iteration)")
    expect(theme).toContain('background: #292929;\n  color: #cecece;')
  })

  it('keeps chat message sender colors genuinely distinct in dark mode too', () => {
    expect(theme).toContain("[data-theme='dark'] .message-chatgpt .message-body { border-color: #3a5573; background: #1d2b3d; color: #bcd6f2; }")
    expect(theme).toContain("[data-theme='dark'] .message-wharness .message-body { border-color: #3d5a2e; background: #1e2b18; color: #b8dba0; }")
  })

  it('does not tint large active or verification surfaces green', () => {
    expect(theme).toMatch(/\[data-theme='dark'\] \.composer\.comment-mode \{[^}]*background: #171717;/)
    expect(theme).toContain("[data-theme='dark'] .operation.verification")
    expect(theme).toMatch(/\[data-theme='dark'\] \.operation\.verification,[\s\S]*?background: #252525;/)
    expect(theme).toMatch(/\[data-theme='dark'\] \.desktop-chatgpt-notice \{[^}]*background: #252525;/)
  })

  it('keeps the full settings experience light when the light theme is active', () => {
    expect(settingsFrameSource).toContain('bg-whx-surface')
    expect(settingsFrameSource).toContain('bg-whx-bg')
    expect(connectionSettingsSource).toContain('<SettingsPage title={title} description={description} actions={<Button')
    expect(theme).toMatch(/\[data-theme='light'\] \.remote-instance-card \{[^}]*background: #f8f9f5;/)
    expect(theme).toMatch(/\[data-theme='light'\] \.provider-connection-panel \{[^}]*background: #f2f4ee;/)
    expect(connectionSettingsSource).toContain('border-whx-border-soft bg-whx-bg')
    expect(theme).toMatch(/\[data-theme='light'\] \.remote-instance-grid input,[\s\S]*?background: #fff;/)
    expect(settingsFrameSource).toContain("section === item.id ? '!bg-whx-accent-soft !text-whx-text'")
  })

  it('themes the interrupted-execution recovery cards for dark mode instead of leaving them light-only', () => {
    expect(theme).toMatch(/\[data-theme='dark'\] \.execution-recovery-item \{[^}]*background: var\(--theme-muted\);/)
    expect(theme).toContain("[data-theme='dark'] .execution-recovery-item span")
  })

  it('keeps active chat and editor tabs visibly selected in both palettes', () => {
    expect(theme).toContain('--theme-tab-active: #3574f0')
    expect(theme).toContain('--theme-tab-active: #5e9cff')
    for (const chrome of [chatChrome, editorChrome]) expect(chrome).toContain('${resourceGroupAppearance}')
    expect(resourceGroupAppearance).toContain('data-[selected=true]:border-[color-mix(in_srgb,var(--theme-tab-active)_38%,var(--theme-border))]')
    expect(resourceGroupAppearance).toContain('data-[selected=true]:bg-[color-mix(in_srgb,var(--theme-tab-active)_9%,var(--theme-surface))]')
    expect(tabButtonSource).toContain('aria-selected:text-whx-text')
    expect(tabButtonSource).toContain('bg-whx-muted')
    expect(tabButtonSource).toContain('var(--theme-tab-active)_15%')

  })

  it('keeps legacy controls neutral and gives the context inventory semantic actions', () => {
    expect(theme).toMatch(/\[data-theme='dark'\] \[data-workbench-settings\] \.primary-button \{[^}]*background: #ececec;/)
    expect(theme).toContain("[data-theme='dark'] [data-workbench-settings] input[type='checkbox']")
    expect(theme).toContain('accent-color: #d0d0d0')
    expect(theme).not.toContain('.context-filter-switch')
    expect(theme).not.toContain('.context-rule-state')
    expect(contextInspectorSource).toContain('aria-pressed:!bg-whx-accent-soft')
    expect(contextInspectorSource).toContain("tone={rule.enabled ? 'success' : 'neutral'}")
    expect(contextInspectorSource).toContain('<Button tone="primary" icon="refresh"')
  })
  it('keeps the active linked-project accent restrained in dark mode', () => {
    expect(tabButtonSource).toContain('shadow-none')
    expect(projectChromeSource).toContain('hsl(var(--project-hue)_68%_72%)')
    expect(tabButtonSource).toContain('aria-selected:border-[color-mix(in_srgb,hsl(var(--project-hue)_70%_48%)_38%,var(--theme-border))]')

  })

  it('gives the integrated chat header and every bundle stage a distinct dark treatment', () => {
    expect(theme).toMatch(/:root\[data-theme='dark'\] \.chat-header \{[\s\S]*?background: linear-gradient/)
    // Every bundle stage defined for the light theme must have its own dark treatment (the stage names evolve, so they are read, not listed).
    const stages = [...lightBundleTones.matchAll(/^\.bundle-tone-([\w-]+)\s*\{/gm)].map((match) => match[1])
    expect(stages.length).toBeGreaterThan(8)
    expect(stages.filter((stage) => !theme.includes(`[data-theme='dark'] .bundle-tone-${stage} `))).toEqual([])
  })

  it('keeps the self-evolution change summary readable in dark mode', () => {
    expect(theme).toMatch(/:root\[data-theme='dark'\] \.restart-confirmation-summary \{[^}]*background: linear-gradient\(135deg, #272c24 0%, #242424 100%\);/)
    expect(theme).toMatch(/:root\[data-theme='dark'\] \.restart-confirmation-summary p \{[^}]*color: #f1f4ee;/)
    expect(theme).toContain(":root[data-theme='dark'] .restart-confirmation-summary-label { color: #aebaa8; }")
  })

})


describe('workbench theme registry', () => {
  it('declares IDE families and high contrast using shared semantic tokens', () => {
    expect(theme).toContain(":root[data-ui-theme='jetbrains-darcula']")
    expect(theme).toContain(":root[data-ui-theme='jetbrains-light']")
    expect(theme).toContain(":root[data-ui-theme='vscode-dark']")
    expect(theme).toContain(":root[data-ui-theme='vscode-light']")
    expect(theme).toContain(":root[data-ui-theme='high-contrast']")
    expect(theme).toContain('--theme-accent: #d7ff76')
    expect(theme).toContain('.theme-preview-original')
    expect(theme).toContain('.theme-preview-jetbrains-darcula')
    expect(theme).toContain('.theme-preview-vscode-dark')
  })

  it('keeps accent colors independent from the selected IDE family', () => {
    expect(theme).toContain("[data-ui-accent='blue']")
    expect(theme).toContain("[data-ui-accent='violet']")
    expect(theme).toContain("[data-ui-accent='orange']")
    expect(theme).toContain("[data-ui-accent='rose']")
    expect(theme).toContain("[data-ui-accent='cyan']")
  })

  it('keeps settings cards and native select menus on the selected IDE palette', () => {
    expect(settingsPageSource).toContain('border-whx-border-soft')
    expect(settingsPageSource).toContain('!text-whx-text')
    expect(settingsFrameSource).toContain('!border-0')
    expect(settingsFrameSource).toContain('!text-whx-text')
    expect(appearanceChoicesSource).toContain('<Select aria-label={uiText("Tema da interface")}')
    expect(theme).toContain('background: var(--theme-elevated); color: var(--theme-text);')
    expect(theme).toContain(':root[data-ui-theme] option { background-color: var(--theme-elevated); color: var(--theme-text); }')
    expect(theme).toContain(':root[data-ui-theme] option:checked { background-color: var(--theme-accent-soft); color: var(--theme-text); }')
  })
})


describe('native Wharnex premium palette', () => {
  it('uses the restrained native Wharnex palette without overriding alternate IDE families', () => {
    expect(theme).toContain("/* Original Wharnex palette, aligned with the operator reference board")
    expect(theme).toContain("--theme-bg: #13161b")
    expect(theme).toContain("--theme-surface: #1b2028")
    expect(theme).toContain("--theme-elevated: #242b35")
    expect(theme).toContain("--theme-hover: #2c3645")
    expect(theme).toContain("--theme-accent: #65cdbb")
    expect(theme).toContain("--theme-accent-soft: rgba(101,205,187,.13)")
    expect(theme).toContain(":root[data-theme='dark'][data-ui-theme='original']")
  })
})
