import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentProps } from 'react'
import { api } from '../../../lib/transport/http/api'
import { emptyOrchestratorTaskCounts } from '../../../lib/orchestrator/coordination/orchestratorApi'
import type { ChatAgentTask, OrchestratorOverview, Session } from '../../../types'
import { ChatPanel } from '../../chat/panel/ChatPanel'
import { OrchestratorWorkspace } from './OrchestratorWorkspace'

vi.mock('../../chat/panel/ChatPanel', () => ({ ChatPanel: () => <div data-testid="chat-panel-stub"/> }))

const session = {
  id: 'ses-orchestrator', project_path: '/workspace/demo', state: 'ready', execution_mode: 'protected', automation_mode: 'auto', chat_transport_mode: 'scraper', effort_level: 'high', created_at: '2026-09-12T15:00:00.000Z',
  context: { id: 'ctx', manifest: { id: 'ctx', project_root: '/workspace/demo', sha256: 'abc', files: [], excluded: [], text_truncated: false } },
} satisfies Session

// This workspace stays mounted (CSS-hidden) whenever another mode is active,
// so a naive mount-time setInterval polled every 5s forever even while the
// operator was looking at Agent or Editor mode the whole time.
describe('OrchestratorWorkspace polling', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(api, 'orchestratorOverview').mockResolvedValue({ plans: [], tasks: [], task_counts: emptyOrchestratorTaskCounts(), planning_requests: [], mutation_slots: 1, mutation_slots_used: 0 })
    vi.spyOn(api, 'chatAgentTasks').mockResolvedValue({ tasks: [] })
  })
  afterEach(() => { delete window.wharnessDesktop; vi.useRealTimers(); vi.restoreAllMocks() })

  it('does not poll while inactive', async () => {
    render(<OrchestratorWorkspace session={session} chatProps={{} as ComponentProps<typeof ChatPanel>} active={false} onError={() => undefined}/>)
    await act(async () => { await Promise.resolve() })
    expect(api.orchestratorOverview).not.toHaveBeenCalled()

    await act(async () => { vi.advanceTimersByTime(20_000) })
    expect(api.orchestratorOverview).not.toHaveBeenCalled()
  })


  it('submits a one-shot bootstrap objective when a new project starts in Orchestrator', async () => {
    const proposal = { request_id: 'orp-bootstrap', worker_task_id: 'task-bootstrap', delivery_status: 'PENDING' }
    const propose = vi.spyOn(api, 'proposeOrchestratorPlan').mockResolvedValue(proposal)
    const accepted = vi.fn()
    const props = {
      session,
      chatProps: {} as ComponentProps<typeof ChatPanel>,
      active: true,
      bootstrapObjective: 'Criar uma plataforma de reservas',
      bootstrapIncludeContext: false,
      onBootstrapAccepted: accepted,
      onError: vi.fn(),
    }

    const view = render(<OrchestratorWorkspace {...props}/>)
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() })

    expect(propose).toHaveBeenCalledWith(session.id, 'Criar uma plataforma de reservas', { include_context: false })
    expect(accepted).toHaveBeenCalledTimes(1)

    view.rerender(<OrchestratorWorkspace {...props}/>)
    await act(async () => { await Promise.resolve() })
    expect(propose).toHaveBeenCalledTimes(1)
  })

  it('polls every 5s once active, and stops again once it becomes inactive', async () => {
    const { rerender } = render(<OrchestratorWorkspace session={session} chatProps={{} as ComponentProps<typeof ChatPanel>} active onError={() => undefined}/>)
    await act(async () => { await Promise.resolve() })
    expect(api.orchestratorOverview).toHaveBeenCalledTimes(1)

    await act(async () => { vi.advanceTimersByTime(5_000); await Promise.resolve() })
    expect(api.orchestratorOverview).toHaveBeenCalledTimes(2)

    rerender(<OrchestratorWorkspace session={session} chatProps={{} as ComponentProps<typeof ChatPanel>} active={false} onError={() => undefined}/>)
    const callsWhenDeactivated = vi.mocked(api.orchestratorOverview).mock.calls.length
    await act(async () => { vi.advanceTimersByTime(20_000) })
    expect(api.orchestratorOverview).toHaveBeenCalledTimes(callsWhenDeactivated)
  })

  it('opens, refreshes, closes and reopens planning detail without leaving Overview', async () => {
    const planningRequest = {
      request_id: 'orp-detail',
      task_id: 'cat-detail',
      objective: 'Detalhar pedido',
      status: 'RUNNING',
      attempt: 1,
      max_attempts: 8,
      created_at: '2026-09-28T01:00:00Z',
      updated_at: '2026-09-28T01:05:00Z',
    }
    vi.mocked(api.orchestratorOverview).mockResolvedValue({
      plans: [],
      tasks: [],
      task_counts: emptyOrchestratorTaskCounts(),
      planning_requests: [planningRequest],
      mutation_slots: 1,
      mutation_slots_used: 0,
    })
    const detail = {
      request_id: planningRequest.request_id,
      task_id: planningRequest.task_id,
      status: planningRequest.status,
      attempt: planningRequest.attempt,
      max_attempts: planningRequest.max_attempts,
      objective: planningRequest.objective,
      include_context: false,
      project_files: [],
      attachments: [],
      attempts: [],
      tasks: [],
    }
    const loadDetail = vi.spyOn(api, 'orchestratorPlanningDetail').mockResolvedValue(detail)

    render(<OrchestratorWorkspace session={session} chatProps={{} as ComponentProps<typeof ChatPanel>} active onError={() => undefined}/>)
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    fireEvent.click(screen.getByRole('button', { name: 'Abrir detalhe de Detalhar pedido' }))
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(loadDetail).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('tab', { name: 'Resumo' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Atualizar detalhe do planeamento' }))
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(loadDetail).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole('button', { name: 'Fechar detalhe do planeamento' }))
    expect(screen.queryByRole('tab', { name: 'Resumo' })).toBeNull()
    expect(screen.getByText('Em planejamento')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir detalhe de Detalhar pedido' }))
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(loadDetail).toHaveBeenCalledTimes(3)
    expect(screen.getByRole('tab', { name: 'Resumo' })).toBeTruthy()
  })


  it('opens Tasks from planning detail with the selected plan filter active', async () => {
    const planningRequest = {
      request_id: 'orp-filter',
      task_id: 'cat-filter',
      objective: 'Filtrar dashboard',
      status: 'COMPLETE',
      attempt: 1,
      max_attempts: 8,
      created_at: '2026-09-28T02:00:00Z',
      updated_at: '2026-09-28T02:05:00Z',
    }
    const plan = {
      id: 'opl-selected',
      project_path: session.project_path,
      title: 'Plano selecionado',
      objective: 'Filtrar tasks',
      status: 'ACTIVE' as const,
      created_at: '2026-09-28T02:01:00Z',
      updated_at: '2026-09-28T02:06:00Z',
    }
    const selected = { id: 'Selected task', project_path: session.project_path, plan_id: plan.id, title: 'Selected task', status: 'READY' as const, condition: 'none' as const, priority: 'normal' as const, parallelizable: false, created_at: '2026-09-28T02:02:00Z', updated_at: '2026-09-28T02:06:00Z' }
    const other = { ...selected, id: 'Other task', title: 'Other task', plan_id: 'opl-other' }
    const manual = { ...selected, id: 'Manual task', title: 'Manual task', plan_id: undefined }
    const counts = emptyOrchestratorTaskCounts()
    counts.READY = 3
    vi.mocked(api.orchestratorOverview).mockResolvedValue({ plans: [plan], tasks: [selected, other, manual], task_counts: counts, planning_requests: [planningRequest], mutation_slots: 1, mutation_slots_used: 0 })
    vi.spyOn(api, 'orchestratorPlanningDetail').mockResolvedValue({
      request_id: planningRequest.request_id,
      task_id: planningRequest.task_id,
      status: planningRequest.status,
      attempt: planningRequest.attempt,
      max_attempts: planningRequest.max_attempts,
      objective: planningRequest.objective,
      include_context: false,
      project_files: [],
      attachments: [],
      attempts: [],
      plan,
      tasks: [],
    })
    vi.spyOn(api, 'orchestratorTasks').mockResolvedValue({ tasks: [], total: 0, has_more: false })

    render(<OrchestratorWorkspace session={session} chatProps={{} as ComponentProps<typeof ChatPanel>} active onError={() => undefined}/>)
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    fireEvent.click(screen.getByRole('button', { name: 'Abrir detalhe de Filtrar dashboard' }))
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    fireEvent.click(screen.getByRole('button', { name: 'Ver tasks' }))
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    expect(screen.getByRole('status').textContent).toContain('Plano selecionado')
    expect(screen.getByText('Selected task')).toBeTruthy()
    expect(screen.queryByText('Other task')).toBeNull()
    expect(screen.queryByText('Manual task')).toBeNull()
  })


  it('keeps multiple Worker monitors open and removes only the obsolete follow', async () => {
    const firstRequest = {
      request_id: 'orp-follow-one', task_id: 'cat-follow-one', objective: 'Primeiro plano', status: 'RUNNING', attempt: 1, max_attempts: 8,
      created_at: '2026-09-29T08:00:00Z', updated_at: '2026-09-29T08:01:00Z',
    } satisfies OrchestratorOverview['planning_requests'][number]
    const secondRequest = {
      ...firstRequest, request_id: 'orp-follow-two', task_id: 'cat-follow-two', objective: 'Segundo plano', status: 'LEASED',
    } satisfies OrchestratorOverview['planning_requests'][number]
    const firstTask: ChatAgentTask = {
      task_id: firstRequest.task_id, type: 'ORCHESTRATOR_PLAN', project_id: '', chat_id: '', session_id: '', request_id: firstRequest.request_id,
      root_request_id: firstRequest.request_id, conversation_id: '', parent_task_id: '', priority: 0, status: 'RUNNING', not_before: '', attempt: 1,
      max_attempts: 8, dedupe_key: '', assigned_worker: '', keep_flowing: false, lease_owner: 'desktop:test:worker-2', payload: {}, last_error: '',
      created_at: firstRequest.created_at, updated_at: firstRequest.updated_at,
    }
    const secondTask: ChatAgentTask = {
      ...firstTask, task_id: secondRequest.task_id, request_id: secondRequest.request_id, root_request_id: secondRequest.request_id,
      status: 'LEASED', lease_owner: 'desktop:test:worker-3', created_at: secondRequest.created_at, updated_at: secondRequest.updated_at,
    }
    let currentOverview: OrchestratorOverview = {
      plans: [], tasks: [], task_counts: emptyOrchestratorTaskCounts(), planning_requests: [firstRequest, secondRequest], mutation_slots: 1, mutation_slots_used: 0,
    }
    let currentTasks = [firstTask, secondTask]
    vi.mocked(api.orchestratorOverview).mockImplementation(async () => currentOverview)
    vi.mocked(api.chatAgentTasks).mockImplementation(async () => ({ tasks: currentTasks }))

    const agents = {
      // Following a Worker mounts an interaction view over its card; the monitor calls were replaced by interaction calls.
      openInteraction: vi.fn(async () => undefined),
      closeInteraction: vi.fn(async () => undefined),
      setInteractionBounds: vi.fn(async () => undefined),
      onState: vi.fn(() => () => undefined),
    }
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<OrchestratorWorkspace session={session} chatProps={{} as ComponentProps<typeof ChatPanel>} active onError={() => undefined}/>)
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    fireEvent.click(screen.getAllByRole('button', { name: 'Acompanhar instância' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Acompanhar instância' }))
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    expect(screen.getByText('Seguindo Worker 2')).toBeTruthy()
    expect(screen.getByText('Seguindo Worker 3')).toBeTruthy()
    expect(agents.openInteraction).toHaveBeenCalledWith('worker-2', expect.anything())
    expect(agents.openInteraction).toHaveBeenCalledWith('worker-3', expect.anything())
    expect(agents.closeInteraction).not.toHaveBeenCalled()

    currentOverview = {
      ...currentOverview,
      planning_requests: [{ ...firstRequest, status: 'DONE' }, secondRequest],
    }
    currentTasks = [{ ...firstTask, status: 'DONE' }, secondTask]
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Atualizar Orchestrator' }))
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve()
    })

    expect(screen.queryByText('Seguindo Worker 2')).toBeNull()
    expect(screen.getByText('Seguindo Worker 3')).toBeTruthy()
    expect(agents.closeInteraction).toHaveBeenCalledWith('worker-2')
    expect(agents.closeInteraction).not.toHaveBeenCalledWith('worker-3')

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Supervisor' }))
      await Promise.resolve(); await Promise.resolve()
    })
    expect(screen.queryByText('Seguindo Worker 3')).toBeNull()
    expect(agents.closeInteraction).toHaveBeenCalledWith('worker-3')
  })

})
