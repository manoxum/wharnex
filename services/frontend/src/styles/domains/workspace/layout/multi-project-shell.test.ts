import { describe, expect, it } from 'vitest'
import headerSource from '../../../../components/workspace/shell/chrome/frame/WorkbenchHeader.tsx?raw'
import { firstRule } from '../../../cascade/styleRules'
import { projectTabsSource, tabButtonSource, projectChromeSource } from '../../../cascade/tabStyles'

describe('multi-project shell chrome', () => {
  it('uses the shell header as draggable title-bar chrome without swallowing controls', () => {
    expect(headerSource).toContain('[-webkit-app-region:drag]')
    expect(headerSource).toContain('[-webkit-app-region:no-drag]')
    expect(headerSource).toContain('!h-16 !min-h-16')
    expect(firstRule('.desktop-shell-root')).toContain('grid-template-rows: auto minmax(0, 1fr)')
    expect(projectTabsSource).toContain('[-webkit-app-region:no-drag]')
  })
  it('restores the restrained original project hue, rounded button and active selection', () => {
    expect(projectTabsSource).toContain('style={accentStyle(path)}')
    expect(projectChromeSource).toContain('hsl(var(--project-hue)_68%_72%)')
    expect(tabButtonSource).toContain('shadow-none')
    expect(tabButtonSource).toContain('aria-selected:border-[color-mix(in_srgb,hsl(var(--project-hue)_70%_48%)_38%,var(--theme-border))]')
    expect(projectTabsSource).toContain('appearance="project"')
  })
  it('keeps unlink affordance embedded as a separate explicit project action', () => {
    expect(projectTabsSource).toContain('absolute right-1 top-1/2')
    expect(projectTabsSource).toContain('onClick={() => onUnbind(path)}')
    expect(projectTabsSource).toContain('aria-label={`Desvincular ${projectName(path)} desta janela`}')
  })
  it('emphasizes only the active project on composer input and respects reduced motion', () => {
    expect(projectTabsSource).toContain('active && composerTypingProject === path')
    expect(projectTabsSource).toContain("typing ? projectTypingChrome : ''")
    expect(projectChromeSource).toContain('motion-reduce:animate-none')
    expect(projectChromeSource).toContain('wharnex-project-composer-pulse')
  })
})
