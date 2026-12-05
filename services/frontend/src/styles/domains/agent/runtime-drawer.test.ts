import { describe, expect, it } from 'vitest'
import drawer from '../../../components/agent/runtime/AgentRuntimeDrawer.tsx?raw'
import roster from '../../../components/agent/runtime/inspection/AgentRoster.tsx?raw'
import health from '../../../components/agent/runtime/inspection/RuntimeHealthPanel.tsx?raw'
import metrics from '../../../components/presentation/tools/ToolWorkspace.tsx?raw'
import { css, firstRule } from '../../cascade/styleRules'

describe('agent runtime workbench', () => {
  it('groups capacity, health and selected instance through shared theme-aware primitives', () => {
    expect(drawer).toContain('<ToolMetrics')
    for (const label of ['instâncias', 'ocupadas', 'noutro projeto', 'Workers']) expect(drawer).toContain(label)
    for (const label of ['Total Workers', 'Total Supervisores', 'Total Agent', 'Desktop', 'Total']) expect(health).toContain(label)
    expect(firstRule('.agent-runtime-scale')).toContain('grid-template-columns:repeat(2,minmax(0,1fr))')
    expect(roster).toContain('selectedId === agent.id')
    expect(roster).toContain('shadow-[inset_2px_0_var(--theme-tab-active)]')
    expect(roster).toContain('<StatusBadge tone={tone}>')
    expect(roster).toContain('foreignProject(agent, projectPath)')
    expect(css).not.toContain('.agent-runtime-summary {')
  })
  it('allocates a bounded scrollable roster and detail using the tool container width', () => {
    expect(drawer).toContain('@container !flex !h-full !min-h-0 !flex-col')
    expect(drawer).toContain('@min-[650px]:grid-cols-[minmax(210px,38%)_minmax(0,1fr)]')
    expect(drawer).toContain('grid-rows-[minmax(130px,35%)_minmax(0,1fr)]')
    expect(roster).toContain('min-h-0 flex-1 overflow-y-auto')
    expect(metrics).toContain('flex-wrap gap-x-8')
    expect(metrics).toContain('flex items-center gap-3')
  })
})
