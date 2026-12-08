import { tabBarSource, tabButtonSource } from '../../cascade/tabStyles'
import { resourceGroupAppearance } from '../../../components/presentation/tabs'
import { describe, expect, it } from 'vitest'
import { lastRule } from '../../cascade/styleRules'

describe('terminal and editor execution CSS', () => {
  it('keeps terminal tabs compact without exposing the horizontal scrollbar', () => {
    const tabs = tabBarSource
    const activeTab = tabButtonSource
    expect(tabs).toContain('overflow-x-auto')
    expect(tabs).toContain('[scrollbar-width:none]')
    expect(tabs).toContain('[&::-webkit-scrollbar]:hidden')
    expect(activeTab).toContain('aria-selected={selected}')
    expect(resourceGroupAppearance).toContain('data-[selected=true]:border-[color-mix(in_srgb,var(--theme-tab-active)_38%,var(--theme-border))]')
  })

  it('renders package script actions as a green play affordance in the Monaco gutter', () => {
    const glyph = lastRule('.editor-run-glyph::before')
    expect(glyph).toContain("content: '▶'")
    expect(glyph).toContain('color: #78b841')
  })
})
