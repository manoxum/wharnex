import plan from '../../../components/editor/inspector/plan/PlanView.tsx?raw'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(resolve(process.cwd(), 'src/styles/domains/activity/activity-history.css'), 'utf8')
const planSurface = readFileSync(resolve(process.cwd(), 'src/components/execution/history/PlanHistorySurface.tsx'), 'utf8')
const executionSurface = readFileSync(resolve(process.cwd(), 'src/components/execution/history/ExecutionHistorySurface.tsx'), 'utf8')
function rule(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return css.match(new RegExp(`(?:^|})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm'))?.[1] || ''
}

describe('durable activity history styling', () => {
  it('makes Main Request execution cards denser and calmer', () => {
    const card = rule('.main-request-block')
    const summary = rule('.main-request-block > .main-request-summary')
    expect(card).toContain('border-radius: 12px')
    expect(summary).toContain('min-height: 58px')
    expect(summary).toContain('grid-template-columns: 30px minmax(0, 1fr) auto')
    expect(css).not.toContain('linear-gradient')
  })

  it('groups metadata separately from export and disclosure icons', () => {
    const controls = rule('.history-action,\n.history-chevron')
    const meta = rule('.main-request-summary-meta,\n.main-request-plan-meta,\n.execution-subtask-meta')
    const actions = rule('.history-summary-actions')
    expect(controls).toContain('width: 26px')
    expect(meta).toContain('display: flex')
    expect(meta).toContain('flex-wrap: nowrap')
    expect(actions).toContain('display: inline-flex')
    expect(actions).toContain('border: 1px solid var(--theme-border-soft)')
    expect(actions).toContain('border-radius: 9px')
    expect(css).toContain('.history-summary-actions .history-action,')
    expect(css).toContain('transform: rotate(90deg)')
    expect(css).toContain('.execution-expand.open { transform: rotate(90deg); }')
  })

  it('uses the same context and action grouping in plans and executions', () => {
    expect(planSurface.match(/history-summary-actions/g)?.length).toBe(2)
    expect(executionSurface.match(/history-summary-actions/g)?.length).toBe(2)
    expect(planSurface.match(/history-summary-context/g)?.length).toBe(2)
    expect(executionSurface.match(/history-summary-context/g)?.length).toBe(2)
  })

  it('keeps the action cluster intact while compacting narrow inspectors', () => {
    expect(css).toContain('.history-summary-context { display: none; }')
    expect(css).toContain('@container request-history (max-width: 460px)')
  })

  it('keeps the nested current-plan controls intrinsic and without legacy overrides', () => {
    expect(plan).toContain('plan-control-surface grid gap-3')
    expect(plan).toContain('flex min-w-0 flex-1 items-start')
    expect(plan).toContain('flex flex-wrap items-center gap-2')
    expect(css).not.toContain('.history-current-plan .plan-control-surface {')
    expect(css).not.toContain('.history-current-plan .plan-control-copy {')
  })
  it('keeps narrow plan content fluid while preserving independent history breakpoints', () => {
    expect(plan).toContain('@container grid min-w-0 content-start')
    expect(plan).not.toContain('basis-[320px]')
    expect(css).toContain('@container request-history (max-width: 660px)')
    expect(css).toContain('@container request-history (max-width: 460px)')
  })
})
