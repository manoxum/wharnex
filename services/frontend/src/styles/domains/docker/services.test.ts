import catalogue from '../../../components/docker/services/catalog/DockerCatalog.tsx?raw'
import { describe, expect, it } from 'vitest'
import panel from '../../../components/docker/services/DockerServicesPanel.tsx?raw'
import chrome from '../../../components/docker/services/resources/ResourceChrome.tsx?raw'
import details from '../../../components/docker/services/resources/ResourceDetails.tsx?raw'
import { css } from '../../cascade/styleRules'
import { tabButtonSource, tabBarSource } from '../../cascade/tabStyles'

describe('Docker resource workbench', () => {
  it('owns its theme, accessible resource hierarchy, detail actions and responsive geometry', () => {
    expect(panel).toContain('@container flex h-full min-h-0 min-w-0 flex-col bg-whx-bg text-whx-text')
    expect(catalogue).toContain('@min-[960px]:grid-cols-[minmax(260px,38%)_minmax(0,1fr)]')
    expect(catalogue).toContain('grid-rows-[minmax(180px,1fr)_minmax(180px,1fr)]')
    expect(catalogue).toContain('@min-[960px]:grid-cols-[280px_minmax(0,1fr)]')
    expect(catalogue).toContain('gap-px bg-whx-border-soft')
    expect(catalogue).toContain('role="table"')
    expect(catalogue).toContain('aria-label={uiText("Resource details")}')
    expect(chrome).toContain('!grid-cols-[12px_16px_minmax(0,1fr)_auto]')
    expect(chrome).toContain('aria-expanded={open}')
    expect(chrome).toContain('focus-visible:!outline-whx-focus')
    expect(details).toContain('role="toolbar"')
    expect(details).toContain('container.protected')
    expect(details).toContain('disabled={Boolean(volume.in_use) || resourceBusy}')
    expect(chrome).toContain('grid-cols-[minmax(80px,28%)_minmax(0,1fr)]')
    expect(tabBarSource).toContain('group/tabs flex')
    expect(tabButtonSource).toContain('aria-selected:border-[color-mix(in_srgb,var(--theme-tab-active)_38%,var(--theme-border))]')
    expect(css).not.toContain('.docker-section-heading {')
    expect(css).not.toContain('.docker-fact {')
  })
})
