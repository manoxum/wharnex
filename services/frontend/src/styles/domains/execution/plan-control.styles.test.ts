import plan from '../../../components/editor/inspector/plan/PlanView.tsx?raw'
import tools from '../../../components/presentation/tools/ToolWorkspace.tsx?raw'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readStyleSource } from '../../cascade/readStyleSource'

const css = readStyleSource('styles/domains/execution/plan-control.css')
const legacy = readFileSync(resolve(process.cwd(), 'src/styles/legacy/styles.css'), 'utf8')

function rule(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return css.match(new RegExp(`(?:^|})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm'))?.[1] || ''
}

describe('plan control surface CSS', () => {
  it('uses shared theme surfaces for contract, decisions and auxiliary controls', () => {
    expect(plan).toContain('plan-control-surface grid gap-3 overflow-hidden rounded-lg border border-whx-border-soft bg-whx-surface')
    expect(plan).toContain('grid gap-4 p-4')
    expect(plan).toContain('flex flex-wrap items-center gap-2')
    expect(plan).toContain('plan-manual-tools flex flex-wrap')
    expect(plan).toContain('border-t border-whx-border-soft bg-whx-side p-3')
    expect(plan).toContain('<ExecutionConsentAction')
    expect(plan).toContain('<ExecutionApprovalPanel')
    expect(css).not.toContain('.plan-control-surface {')
  })
  it('keeps auxiliary controls explicit and readable', () => {
    expect(plan).toContain('Descarregar patches')
    expect(plan).toContain('Copiar lote de comandos')
    expect(plan).toContain('!min-h-8')
    expect(plan).toContain('!text-whx-label')
    expect(plan).toContain('text-whx-caption')
  })
  it('reflows from the inspector width without fixed flex bases', () => {
    expect(plan).toContain('@container grid min-w-0 content-start')
    expect(plan).toContain('@min-[700px]:grid-cols-2')
    expect(plan).toContain('flex min-w-0 flex-1 items-start')
    expect(plan).not.toContain('basis-[320px]')
    expect(plan).toContain('flex flex-wrap items-center gap-2')
  })
  it('shares the metric band and readable heading hierarchy with the other tools', () => {
    expect(plan).toMatch(/<ToolMetrics [^\n]+label="Impacto do plano" items=\{\[/)
    expect(plan).toContain('[&>h3]:!text-whx-heading')
    expect(tools).toContain('flex-wrap gap-x-8')
    expect(tools).toContain('flex items-center gap-3')
  })

  it('styles Main Request and subplan summaries as nested disclosure cards', () => {
    const history = rule('.main-request-history')
    const summary = rule('.main-request-block > .main-request-summary')
    const subplan = rule('.main-request-plan-row')

    expect(history).toContain('container-type: inline-size')
    expect(summary).toContain('grid-template-columns: 36px minmax(0, 1fr) auto')
    expect(subplan).toContain('border-radius: 11px')
    expect(css).toContain('@container request-history (max-width: 660px)')
  })

  it('presents execution subtasks as expandable cards instead of a flat stream', () => {
    const list = rule('.execution-subtask-list')
    const card = rule('.execution-subtask')
    const summary = rule('.execution-subtask > .execution-subtask-summary')

    expect(list).toContain('display: grid')
    expect(card).toContain('border-radius: 11px')
    expect(summary).toContain('grid-template-columns: 30px minmax(0, 1fr) auto')
    expect(css).toContain('.execution-subtask[open] > .execution-subtask-summary')
    expect(css).not.toContain('linear-gradient')
  })

  it('keeps the extracted control styling out of the legacy stylesheet', () => {
    expect(legacy).not.toContain('.plan-control-surface {')
    expect(legacy).not.toContain('.plan-control-primary {')
    expect(legacy).not.toContain('.plan-manual-tools {')
  })
})
