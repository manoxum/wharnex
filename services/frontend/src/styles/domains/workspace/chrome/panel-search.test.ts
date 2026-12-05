import controls from '../../../../components/presentation/workbench/controls.tsx?raw'
import library from '../../../../components/artifacts/explorer/ArtifactExplorerPanel.tsx?raw'
import search from '../../../../components/presentation/tools/ToolWorkspace.tsx?raw'
import { describe, expect, it } from 'vitest'
import { firstCascadeRule, lastRule } from '../../../cascade/styleRules'

describe('panel search controls CSS', () => {
  it('shares one polished search treatment across compact drawers and utility panels', () => {
    const field = firstCascadeRule('.panel-search-field') // the base treatment; a later rule only sets the control token height
    const focused = lastRule('.panel-search-field:focus-within')
    const input = lastRule('.panel-search-field input')
    const archiveSearch = search
    const artifactControls = controls

    expect(field).toContain('height: 38px')
    expect(field).toContain('border-radius: 10px')
    expect(field).toContain('background: color-mix')
    expect(focused).toContain('box-shadow: 0 0 0 2px')
    expect(input).toContain('background: transparent')
    expect(input).toContain('var(--ui-font-family)')
    expect(archiveSearch).toContain('!w-full !appearance-none !pl-8 !pr-9')
    expect(library).toContain('<Select value={sortMode}')
    expect(library).toContain('<ToolSearch label="Pesquisar ficheiros"')
    expect(artifactControls).toContain('!min-h-9')
    expect(artifactControls).toContain('!rounded-lg')
  })
})
