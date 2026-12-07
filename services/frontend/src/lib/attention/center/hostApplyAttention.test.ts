import { describe, expect, it } from 'vitest'
import type { Session } from '../../../types'
import { hostApplyAttention, hostRecoveryAttention } from './hostApplyAttention'

describe('hostApplyAttention', () => {
  it('offers a host Apply retry for an integration-layer blocker instead of asking for new evidence', () => {
    const card = hostApplyAttention({ failure_kind: 'integration_action_required' } as Session)
    expect(card?.title).toBe('Integração a reconciliar pelo Wharnex')
    expect(card?.detail).not.toMatch(/evidência/)
  })

  it('shows the backend remedy verbatim for a blocked host worktree', () => {
    const card = hostApplyAttention({ failure_kind: 'host_working_state_blocked', last_repair_error: 'remova .git/index.lock' } as Session)
    expect(card?.detail).toBe('remova .git/index.lock')
  })

  it('shows the obstructed build output for a retryable self-evolution Apply', () => {
    const detail = 'Restore access to services/frontend/dist/monaco/vs'
    const card = hostApplyAttention({ failure_kind: 'self_evolution_artifacts_blocked', last_repair_error: detail } as Session)
    expect(card).toEqual({ title: 'Artefatos do build bloqueados', detail })
  })

  it('ignores failures that a host Apply retry cannot clear', () => {
    expect(hostApplyAttention({ failure_kind: 'planner_guidance_required' } as Session)).toBeUndefined()
  })

  it('offers a local retry for a failed dependency download only when a candidate was retained', () => {
    const detail = 'Prisma engine download failed'
    const session = { failure_kind: 'host_build_dependency_network', last_repair_error: detail } as Session
    expect(hostRecoveryAttention(session)).toBeUndefined()
    expect(hostRecoveryAttention({ ...session, pending_host_changes: [{}] } as Session)).toMatchObject({
      action: 'retry-host-apply',
      title: 'Download de dependências bloqueou a aplicação',
      detail: expect.stringContaining(detail),
    })
  })

  it('shows an execution blocker before offering any unrelated retained Apply', () => {
    const detail = 'Preserve as alterações em services/app/src/pages/Transfers.tsx.'
    expect(hostRecoveryAttention({
      state: 'failed',
      failure_kind: 'host_working_state_blocked',
      plan: { plan_id: 'current' },
      last_execution: { plan_id: 'current', success: false },
      pending_host_changes: [{ plan: { plan_id: 'previous' } }],
      last_repair_error: detail,
    } as Session)).toEqual({ id: 'host-execution-blocked', title: 'Alterações locais bloqueiam a execução', detail })
  })
})
