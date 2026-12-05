import { runtime, agentsBridge } from './inspection/testing'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AgentRuntimeDrawer } from './AgentRuntimeDrawer'

const dialog = vi.hoisted(() => ({ confirm: vi.fn(async () => true) }))
vi.mock('../../../lib/desktop/bridge/appDialog', () => ({ confirmDialog: dialog.confirm }))
// The per-type policies come from the backend; this fake is the durable hold
// store the Policies tab reads and writes.
const holds = vi.hoisted(() => {
  const state = { suspended: new Set<string>(['RENAME_CHAT']) }
  const policy = (type: string, pool: string) => ({ type, pool, uploads: false, state: state.suspended.has(type) ? 'suspended' : 'active', hold: { name: `task:${type}`, active: state.suspended.has(type), level: 0, reason: '', source: '', updated_at: '' }, cooldowns: [] })
  return {
    state,
    api: {
      list: vi.fn(async () => ({ holds: {}, task_policies: [policy('BOT_WRITE', 'supervisor'), policy('RENAME_CHAT', 'worker'), policy('UI_TEST_RUN', 'worker')] })),
      set: vi.fn(async (name: string, update: { active: boolean }) => { const type = name.replace('task:', ''); if (update.active) state.suspended.add(type); else state.suspended.delete(type); return { name, ...update } }),
    },
  }
})
vi.mock('../../../lib/agent/automationHolds', async (original) => ({ ...(await original<object>()), automationHoldsApi: holds.api }))

class TestResizeObserver {
  observe() {}
  disconnect() {}
  unobserve() {}
}

describe('AgentRuntimeDrawer', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', TestResizeObserver))

  afterEach(() => {
    delete window.wharnessDesktop
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('preserves IPC error messages even when they come from another realm', async () => {
    const agents = agentsBridge()
    agents.state = vi.fn(async () => Promise.reject({ message: 'Object has been destroyed' }))
    const onError = vi.fn()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} onError={onError} />)

    await waitFor(() => expect(onError).toHaveBeenCalledWith('Object has been destroyed'))
  })

  it('makes idle, writing, listening, waiting and chat-without-jobs states distinct at a glance', async () => {
    const state = runtime()
    state.agents = [
      { ...state.agents[1], id: 'worker-idle', label: 'Worker idle', role: 'worker', status: 'idle', chat_id: '', task: undefined },
      { ...state.agents[0], id: 'supervisor-empty', label: 'Supervisor empty', status: 'idle', chat_id: 'chat-human', task: undefined },
      { ...state.agents[0], id: 'supervisor-writing', label: 'Supervisor writing', status: 'running', chat_id: 'chat-human', task: { ...state.agents[3].task!, type: 'BOT_WRITE', status: 'RUNNING' } },
      { ...state.agents[3], id: 'worker-listening', label: 'Worker listening', status: 'running', task: { ...state.agents[3].task!, type: 'AWAIT_RESPONSE', status: 'RUNNING' } },
      { ...state.agents[3], id: 'worker-waiting', label: 'Worker waiting', status: 'claimed', task: { ...state.agents[3].task!, type: 'DELETE_BUNDLE', status: 'WAITING' } },
    ]
    window.wharnessDesktop = { agents: agentsBridge(state) } as unknown as WharnessDesktopBridge

    const { container } = render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)

    expect(await screen.findByText('Worker · Ocioso')).toBeTruthy()
    expect(screen.getByText('Supervisor · Chat sem jobs')).toBeTruthy()
    expect(screen.getByText('Supervisor · A escrever')).toBeTruthy()
    expect(screen.getByText('Worker · A escutar')).toBeTruthy()
    expect(screen.getByText('Worker · A aguardar')).toBeTruthy()
    for (const stateName of ['idle', 'chat-empty', 'writing', 'listening', 'waiting']) {
      expect(container.querySelector(`.agent-runtime-list > button.state-${stateName}`)).toBeTruthy()
    }
  })

  it('shows the phase a Worker reports instead of inferring it from the task type', async () => {
    const state = runtime()
    const plan = { ...state.agents[3].task!, type: 'RELEASE_NOTES', status: 'RUNNING' }
    const since = '2026-09-28T01:44:13.000Z'
    state.agents = [
      { ...state.agents[3], id: 'worker-queued', label: 'Worker queued', status: 'running', task: plan, activity: { phase: 'waiting_turn', since, task_id: plan.task_id } },
      { ...state.agents[3], id: 'worker-uploading', label: 'Worker uploading', status: 'running', task: plan, activity: { phase: 'uploading', since, task_id: plan.task_id } },
      { ...state.agents[3], id: 'worker-processing', label: 'Worker processing', status: 'running', task: plan, activity: { phase: 'processing', since, task_id: plan.task_id } },
      { ...state.agents[3], id: 'worker-downloading', label: 'Worker downloading', status: 'running', task: plan, activity: { phase: 'downloading', since, task_id: plan.task_id } },
    ]
    window.wharnessDesktop = { agents: agentsBridge(state) } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)

    // Without the phase, every one of these read "A escrever".
    expect(await screen.findByText('Worker · Na fila de envio')).toBeTruthy()
    expect(screen.getByText('Worker · A carregar ZIP')).toBeTruthy()
    expect(screen.getByText('Worker · GPT a processar')).toBeTruthy()
    expect(screen.getByText('Worker · A descarregar resposta')).toBeTruthy()

    // Every colour a row can take has a legend entry.
    const legend = screen.getByLabelText('Legenda dos estados dos agentes')
    for (const stateName of ['idle', 'waiting', 'loading', 'working', 'writing', 'listening', 'chat-empty', 'paused', 'error', 'stopped', 'draining']) {
      expect(legend.querySelector(`.agent-runtime-dot.state-${stateName}`)).toBeTruthy()
    }
    expect(legend.textContent).toContain('GPT a processar')
    expect(legend.textContent).toContain('A preparar / validar')
  })

  it('groups policy controls into readable operational sections', async () => {
    window.wharnessDesktop = { agents: agentsBridge() } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))

    const provider = screen.getByRole('region', { name: 'Proteção do provedor' })
    const capacity = screen.getByRole('region', { name: 'Capacidade dos agentes' })
    const automation = screen.getByRole('region', { name: 'Automação dos Workers' })

    expect(provider.querySelectorAll('.agent-runtime-policy-wide')).toHaveLength(2)
    expect(capacity.querySelectorAll('.agent-runtime-scale-card')).toHaveLength(4)
    expect(automation.querySelectorAll('.agent-runtime-scale-card')).toHaveLength(2)
  })

  it('toggles Auto scale and global Keep flowing policies', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Inativo' }))
    await waitFor(() => expect(agents.setPolicies).toHaveBeenCalledWith({ auto_scale: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Global inativo' }))
    await waitFor(() => expect(agents.setPolicies).toHaveBeenCalledWith({ keep_flowing_global: true }))
  })

  it('configures the Auto scale ceiling independently from the hard maximum', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir teto Auto scale' }))
    await waitFor(() => expect(agents.setPolicies).toHaveBeenCalledWith({ auto_scale_max_workers: 5 }))
  })

  it('persists the automatic rate-limit suspension from the Policies tab', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))
    const input = screen.getByRole('spinbutton', { name: 'Minutos de suspensão automática por rate limit' })
    expect((input as HTMLInputElement).valueAsNumber).toBe(7.5)
    fireEvent.change(input, { target: { value: '12.5' } })
    fireEvent.blur(input)
    await waitFor(() => expect(agents.setPolicies).toHaveBeenCalledWith({ rate_limit_cooldown_minutes: 12.5 }))
  })

  it('configures Keep flowing for one Worker when global mode is disabled', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByText('Worker 1'))
    fireEvent.click(screen.getByRole('button', { name: 'Keep flowing · inativo' }))
    await waitFor(() => expect(agents.setWorkerKeepFlowing).toHaveBeenCalledWith('worker-1', true))
  })

  it('renders runtime actions as icon-only controls with accessible names', async () => {
    window.wharnessDesktop = { agents: agentsBridge() } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByText('Worker 1'))

    for (const name of ['Keep flowing · inativo', 'Seguir (flow)', 'Interagir aqui', 'Capturar imagem']) {
      const button = screen.getByRole('button', { name })
      expect(button.textContent).toBe('')
      expect(button.querySelector('svg')).toBeTruthy()
      expect(button.getAttribute('title')).toBeTruthy()
    }
  })

  it('reports a fully deferred queue as scheduled rather than as pending backlog', async () => {
    // Bundle-retention cleanup is enqueued PENDING but deferred for days. Such
    // a queue is idle, and must not present an age that suggests stuck work.
    const state = runtime()
    state.queue = {
      queued: 36, counts: { PENDING: 36 }, due: 0, scheduled: 36, blocked: 0,
      oldest_due_created_at: '', next_not_before: '2026-09-13T22:32:18Z',
    }
    window.wharnessDesktop = { agents: agentsBridge(state) } as unknown as WharnessDesktopBridge

    const { container } = render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Runtime/ }))
    expect(screen.getByText('Mais antiga por executar: —')).toBeTruthy()
    const rows = [...container.querySelectorAll('.agent-runtime-queue')].map((row) => row.textContent)
    expect(rows).toContain('0 por executar36 agendadas')
  })

  it('reports exclusivity-guarded work separately from Worker backlog', async () => {
    const state = runtime()
    state.queue = {
      queued: 2, counts: { PENDING: 1, WAITING: 1 }, due: 0, scheduled: 1, guarded: 1, blocked: 0,
      oldest_due_created_at: '', next_not_before: '2026-09-13T22:32:18Z',
    }
    window.wharnessDesktop = { agents: agentsBridge(state) } as unknown as WharnessDesktopBridge

    const { container } = render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Runtime/ }))
    const rows = [...container.querySelectorAll('.agent-runtime-queue')].map((row) => row.textContent)
    expect(rows).toContain('0 por executar1 agendadas1 aguardam liberação')
  })

  it('counts only queued work, never settled tasks or a lifetime total', async () => {
    // A settled task has left the queue; its tally described past throughput
    // while saying nothing about what is waiting to run now.
    const state = runtime()
    state.queue = {
      queued: 3, counts: { PENDING: 2, RUNNING: 1 }, due: 2, scheduled: 1, blocked: 0,
      oldest_due_created_at: '2026-09-11T09:55:00Z', next_not_before: '2026-09-11T10:00:10Z',
    }
    window.wharnessDesktop = { agents: agentsBridge(state) } as unknown as WharnessDesktopBridge

    const { container } = render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Runtime/ }))
    const rows = [...container.querySelectorAll('.agent-runtime-queue')].map((row) => row.textContent)
    expect(rows).toContain('2 PENDING1 RUNNING')
    expect(rows.join(' ')).not.toMatch(/tarefas/)
    expect(rows.join(' ')).not.toMatch(/DONE|FAILED|CANCELLED|ATTENTION/)
  })

  it('shows a durable leased response observation as listening instead of idle', async () => {
    const state = runtime()
    const worker = state.agents.find((agent) => agent.id === 'worker-1')!
    worker.status = 'claimed'
    if (worker.task) worker.task.status = 'LEASED'
    window.wharnessDesktop = { agents: agentsBridge(state) } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    expect(await screen.findByText('Worker · A escutar')).toBeTruthy()
  })

  it('opens and closes live interaction for a Worker browser', async () => {
    const state = runtime()
    const worker = state.agents.find((agent) => agent.id === 'worker-1')!
    worker.status = 'idle'
    worker.task = undefined
    const agents = agentsBridge(state)
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByText('Worker 1'))
    fireEvent.click(screen.getByRole('button', { name: /Interagir aqui/ }))
    await waitFor(() => expect(agents.openInteraction).toHaveBeenCalledWith('worker-1', expect.objectContaining({ width: 1, height: 1 })))
    expect(screen.getByLabelText('Navegador interativo de Worker 1')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Terminar interação/ }))
    await waitFor(() => expect(agents.closeInteraction).toHaveBeenCalledWith('worker-1'))
  })

  it('routes interaction during an active task to the Engine without opening a monitor window', async () => {
    const agents = agentsBridge()
    const listener = vi.fn()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge
    window.addEventListener('wharnex:agent-follow', listener)
    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByText('Worker 1'))
    fireEvent.click(screen.getByRole('button', { name: /Interagir aqui/ }))
    await waitFor(() => expect(listener).toHaveBeenCalledTimes(1))
    expect(agents.openMonitor).not.toHaveBeenCalled()
    expect(agents.openInteraction).not.toHaveBeenCalled()
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ agentId: 'worker-1' })
    window.removeEventListener('wharnex:agent-follow', listener)
  })

  it('closes an idle inline interaction before routing its Worker to the Engine', async () => {
    const state = runtime()
    const worker = state.agents.find((agent) => agent.id === 'worker-1')!
    worker.status = 'idle'
    worker.task = undefined
    const agents = agentsBridge(state)
    const steps: string[] = []
    agents.closeInteraction.mockImplementation(async () => { steps.push('close'); return { ok: true, agentId: 'worker-1', closed: true } })
    const listener = vi.fn(() => { steps.push('follow') })
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge
    window.addEventListener('wharnex:agent-follow', listener)
    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByText('Worker 1'))
    fireEvent.click(screen.getByRole('button', { name: /Interagir aqui/ }))
    await waitFor(() => expect(agents.openInteraction).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: /Seguir \(flow\)/ }))
    await waitFor(() => expect(listener).toHaveBeenCalledTimes(1))
    expect(agents.openMonitor).not.toHaveBeenCalled()
    expect(steps.indexOf('close')).toBeLessThan(steps.indexOf('follow'))
    window.removeEventListener('wharnex:agent-follow', listener)
  })

  it('moves a Worker into the main Engine flow without pre-opening a native window', async () => {
    const agents = agentsBridge()
    const onClose = vi.fn()
    const listener = vi.fn()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge
    window.addEventListener('wharnex:agent-follow', listener)

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={onClose} />)
    fireEvent.click(await screen.findByText('Worker 1'))
    fireEvent.click(screen.getByRole('button', { name: /Seguir \(flow\)/ }))

    await waitFor(() => expect(listener).toHaveBeenCalledTimes(1))
    expect(agents.openMonitor).not.toHaveBeenCalled()
    expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ agentId: 'worker-1' })
    // Following a Worker must not dismiss the panel: the drawer closes only
    // when the operator asks it to.
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Fechar agentes' })).toBeTruthy()
    window.removeEventListener('wharnex:agent-follow', listener)
  })

  it('captures a created browser even before it has a page URL', async () => {
    const state = runtime()
    state.agents[0].browser = { ...state.agents[0].browser, url: '', title: '' }
    const agents = agentsBridge(state)
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    const button = await screen.findByRole('button', { name: /Capturar imagem/ })
    expect(button).not.toHaveProperty('disabled', true)
    fireEvent.click(button)
    await waitFor(() => expect(agents.snapshot).toHaveBeenCalledWith('supervisor-1'))
    expect(await screen.findByRole('img', { name: /Captura do navegador de Supervisor 1/ })).toBeTruthy()
  })


  it('moves durable Worker suspension from Agents into the Policies tab', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    await screen.findByText('Worker 1')
    expect(screen.queryByLabelText('Âmbito da suspensão dos Workers')).toBeNull()

    fireEvent.click(screen.getByRole('tab', { name: /Políticas/ }))
    expect(await screen.findByText('Pool de Workers inteiro')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Minutos até retoma dos Workers'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Suspender Workers' }))

    await waitFor(() => expect(agents.pauseWorkers).toHaveBeenCalledTimes(1))
    const pausedUntil = String(agents.pauseWorkers.mock.calls[0][0] || '')
    expect(Date.parse(pausedUntil)).toBeGreaterThan(Date.now() + 29 * 60_000)
    expect(Date.parse(pausedUntil)).toBeLessThan(Date.now() + 31 * 60_000)
    expect(agents.pauseProvider).not.toHaveBeenCalled()
  })

  it('supports manual Worker suspension and explicit release without pausing Supervisors', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    const { unmount } = render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))
    fireEvent.change(screen.getByLabelText('Modo de retoma dos Workers'), { target: { value: 'manual' } })
    fireEvent.click(screen.getByRole('button', { name: 'Suspender Workers' }))
    await waitFor(() => expect(agents.pauseWorkers).toHaveBeenCalledWith(undefined, []))
    unmount()

    const paused = runtime()
    paused.worker_pause = { paused: true, paused_until: '' }
    paused.policies = { ...paused.policies, workers_suspended: true, workers_suspended_until: '' }
    paused.agents = paused.agents.map((agent) => agent.role === 'worker' ? { ...agent, suspended: true, status: 'idle', task: undefined } : agent)
    const pausedAgents = agentsBridge(paused)
    window.wharnessDesktop = { agents: pausedAgents } as unknown as WharnessDesktopBridge
    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)

    expect(await screen.findByText('Worker · Suspenso')).toBeTruthy()
    expect(screen.getByText('Supervisor · Chat sem jobs')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: /Políticas/ }))
    expect(await screen.findByText('Pool de Workers suspenso · aguarda retoma manual')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retomar Workers' }))
    await waitFor(() => expect(pausedAgents.resumeWorkers).toHaveBeenCalledTimes(1))
    expect(pausedAgents.resumeProvider).not.toHaveBeenCalled()
  })

  it('releases an active rate-limit suspension only after confirmation', async () => {
    const limited = runtime()
    limited.provider = { ...limited.provider, paused: true, paused_until: '2026-09-28T02:30:00.000Z' }
    const agents = agentsBridge(limited)
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge
    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))

    dialog.confirm.mockResolvedValueOnce(false)
    fireEvent.click(screen.getByRole('button', { name: 'Libertar suspensão por rate limit' }))
    await waitFor(() => expect(dialog.confirm).toHaveBeenCalledTimes(1))
    expect(agents.resumeProvider).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Libertar suspensão por rate limit' }))
    await waitFor(() => expect(agents.resumeProvider).toHaveBeenCalledTimes(1))
  })

  it('lists every browser task type with its state and suspends or resumes one durably', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge
    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))
    expect(await screen.findByRole('region', { name: 'Políticas por tipo de tarefa' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Conversa' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Testes UI' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Suspender BOT_WRITE' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar suspensão' }))
    await waitFor(() => expect(holds.api.set).toHaveBeenCalledWith('task:BOT_WRITE', expect.objectContaining({ active: true })))
    fireEvent.click(await screen.findByRole('button', { name: 'Retomar RENAME_CHAT' }))
    await waitFor(() => expect(holds.api.set).toHaveBeenCalledWith('task:RENAME_CHAT', { active: false }))
    expect(screen.queryByLabelText('Âmbito da suspensão dos Workers')).toBeNull()
    expect(agents.pauseWorkers).not.toHaveBeenCalled()
  })

  it('keeps automatic provider rate-limit state separate from manual Worker cooldown', async () => {
    const state = runtime()
    state.provider = { ...state.provider, paused: true, paused_until: '2026-09-11T10:30:00Z', reason: 'HTTP 429' }
    const agents = agentsBridge(state)
    window.wharnessDesktop = { agents } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    fireEvent.click(await screen.findByRole('tab', { name: /Políticas/ }))

    expect(await screen.findByText(/Rate limit ativo/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Suspender Workers' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retomar Workers' })).toBeNull()
  })

  // The pool is shared across every open project. Without naming the owning
  // project, this panel reports "0 available" beside cards that all look idle
  // to whoever reads it from the project that is not running.
  it('names the chat a slot is bound to and opens it', async () => {
    const onGoToChat = vi.fn()
    window.wharnessDesktop = { agents: agentsBridge() } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" chats={[{ id: 'chat-human', title: 'Refatorar o parser', sessionId: 'sess-1' }]} onGoToChat={onGoToChat} onClose={() => undefined} />)

    // supervisor-1 is the panel's default selection, so its detail is already open.
    expect(await screen.findByText('Refatorar o parser')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Abrir o chat Refatorar o parser'))
    expect(onGoToChat).toHaveBeenCalledWith('chat-human', 'sess-1')
  })

  // A slot occupied by another project stays described by that project alone:
  // the shared pool may expose which project is busy, never its conversation.
  it('keeps a foreign slot’s conversation unnamed and offers its project instead', async () => {
    const onFocusProject = vi.fn()
    window.wharnessDesktop = { agents: agentsBridge() } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/beta" chats={[{ id: 'chat-1', title: 'Não deve aparecer', sessionId: 'sess-x' }]} onFocusProject={onFocusProject} onClose={() => undefined} />)

    fireEvent.click(await screen.findByText('Worker 1'))
    expect(screen.queryByText('Não deve aparecer')).toBeNull()
    expect(screen.getByText('Conversa do projeto alpha')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Trazer o projeto alpha para foco'))
    expect(onFocusProject).toHaveBeenCalledWith('/home/op/alpha')
  })

  // A Supervisor mid-request hands its lease back between observations. Reading
  // the lease alone painted it as available on every cycle, which is what made
  // its card flicker for the whole length of an apply.
  it('reports a held Supervisor as occupied with its task between observations', async () => {
    const state = runtime()
    const task = { task_id: 'task-9', type: 'AWAIT_RESPONSE', chat_id: 'chat-human', project_id: '/home/op/alpha', request_id: 'req-9', root_request_id: 'req-9', conversation_id: 'conv-9', status: 'LEASED', attempt: 1, max_attempts: 30, assigned_worker: '', keep_flowing: false, lease_expires_at: '', not_before: '', last_error: '', created_at: '2026-09-11T09:55:00Z', updated_at: '2026-09-11T10:00:00Z' }
    state.agents[0] = { ...state.agents[0], status: 'claimed', occupied: true, project_id: '/home/op/alpha', binding_hold: 'bundle-delivery', last_task: task }
    window.wharnessDesktop = { agents: agentsBridge(state) } as unknown as WharnessDesktopBridge

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)

    expect((await screen.findByText(/AWAIT_RESPONSE · task-9/)).textContent).not.toMatch(/última/)
    expect(screen.getByText('Retido · bundle-delivery')).toBeTruthy()
  })
})
