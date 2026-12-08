import errorToastSource from '../../../../components/attention/center/ErrorToast.tsx?raw'
import metrics from '../../../../components/presentation/tools/ToolWorkspace.tsx?raw'
import roster from '../../../../components/agent/runtime/inspection/AgentRoster.tsx?raw'
import dialogStyleSource from '../../../../lib/desktop/bridge/dialogs/dialogStyle.ts?raw'
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { operationalCss, terminalSource, lastRule, lastRuleIn } from '../../../cascade/styleRules'

import headerSource from '../../../../components/workspace/shell/chrome/frame/WorkbenchHeader.tsx?raw'
import topbarSource from '../../../../components/workspace/shell/WorkspaceTopbar.tsx?raw'

const knowledgeDrawerSource = readFileSync(resolve(process.cwd(), 'src/components/project/knowledge/ProjectKnowledgeDrawer.tsx'), 'utf8')

describe('final workbench visual consolidation', () => {
  it('keeps the late operational stylesheet flat instead of restoring nested cards', () => {
    const runtimeSummary = metrics
    const runtimeDetail = roster
    const taskCard = lastRuleIn(operationalCss, '.chat-agent-task-card')
    expect(operationalCss).toContain('/* Final IDE tool-window grammar: flat lists, separators and quiet state accents. */')
    expect(runtimeSummary).toContain('gap-x-8 gap-y-3 border-b border-whx-border-soft')
    expect(runtimeSummary).not.toContain('shadow-')
    expect(runtimeDetail).toContain('!bg-transparent hover:!bg-whx-hover')
    expect(taskCard).toContain('border-bottom: 1px solid var(--theme-border-soft)')
    expect(taskCard).toContain('box-shadow: none')
    expect(operationalCss).not.toContain('.project-knowledge-index button.active')
    expect(knowledgeDrawerSource).toContain('min-h-11')
    expect(knowledgeDrawerSource).toContain("aria-current={isSelected ? 'page' : undefined}")
  })

  it('uses the restrained semantic palette in the native terminal', () => {
    expect(terminalSource).toContain("foreground: '#EDF1F7'")
    expect(terminalSource).toContain("cursor: '#AABFFF'")
    expect(terminalSource).toContain("red: '#E27676'")
    expect(terminalSource).toContain("yellow: '#D8BB70'")
    expect(terminalSource).toContain("blue: '#7DA7D9'")
    expect(terminalSource).toContain("cyan: '#71B7B0'")
    expect(terminalSource).toContain("magenta: '#B58AC9'")
  })

  it('uses the approved Studio header geometry while keeping secondary chrome quiet', () => {
    expect(topbarSource).toContain('<WorkbenchHeader')
    expect(headerSource).toContain('!h-16 !min-h-16 !basis-auto !shrink-0')
    expect(headerSource).toContain('max-[900px]:!h-auto')
    expect(headerSource).toContain('!border-whx-border !bg-whx-surface')
    expect(lastRule('.mode-switch')).toContain('background: transparent')
    expect(errorToastSource).toContain('border-l-2 border-l-whx-danger')
    expect(dialogStyleSource).toContain('!rounded-lg')
  })
})
