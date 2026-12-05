import { elementBounds } from '../../../../lib/desktop/bridge/desktop'
import type { OperationalState } from '../presentation'
const writingTaskTypes = new Set(['BOT_WRITE', 'RECOVERY_WRITE'])

// What a Worker is actually doing inside its task, reported by the Desktop.
// Inferring it from the task type showed a Worker still waiting its turn at
// the shared pacer as already writing to ChatGPT.
const activityStates: Record<DesktopAgentRuntimeActivityPhase, { key: OperationalState; label: string }> = {
  claimed: { key: 'working', label: 'A iniciar tarefa' },
  waiting_turn: { key: 'waiting', label: 'Na fila de envio' },
  navigating: { key: 'loading', label: 'A abrir conversa' },
  preparing: { key: 'working', label: 'A preparar pedido' },
  uploading: { key: 'writing', label: 'A carregar ZIP' },
  submitting: { key: 'writing', label: 'A submeter pedido' },
  processing: { key: 'listening', label: 'GPT a processar' },
  downloading: { key: 'working', label: 'A descarregar resposta' },
  validating: { key: 'working', label: 'A validar resposta' },
}

export function agentOperationalState(agent: DesktopAgentRuntimeAgent): { key: OperationalState; label: string } {
  if (agent.draining) return { key: 'draining', label: 'A terminar' }
  if (agent.status === 'error') return { key: 'error', label: 'Com erro' }
  const activity = agent.activity && activityStates[agent.activity.phase]
  if (activity && agent.task) return activity
  if (agent.status === 'loading' || agent.browser.loading) return { key: 'loading', label: 'A carregar' }
  if (agent.status === 'stopped' || agent.loop_active === false) return { key: 'stopped', label: 'Parado' }

  const task = engagedTask(agent)
  if (agent.role === 'worker' && agent.suspended && !task) return { key: 'paused', label: 'Suspenso' }
  if (task?.type === 'AWAIT_RESPONSE' || agent.binding_hold === 'expected-bundle' || agent.binding_hold === 'bundle-delivery') return { key: 'listening', label: 'A escutar' }
  if (task && writingTaskTypes.has(task.type)) return { key: 'writing', label: 'A escrever' }
  if (task?.status === 'WAITING' || (agent.occupied && !agent.task)) return { key: 'waiting', label: 'A aguardar' }
  if (task || agent.occupied || agent.status === 'running' || agent.status === 'claimed') return { key: 'working', label: 'Em tarefa' }
  if (agent.chat_id) return { key: 'chat-empty', label: 'Chat sem jobs' }
  return { key: 'idle', label: 'Ocioso' }
}

export function agentDisplayState(agent: DesktopAgentRuntimeAgent, isForeign = false) {
  // Shared pool status may name the owning project, not the task's activity.
  return isForeign ? { key: 'working' as const, label: 'Ocupado noutro projeto' } : agentOperationalState(agent)
}

export function statusLabel(agent: DesktopAgentRuntimeAgent, isForeign = false) {
  const label = agentDisplayState(agent, isForeign).label
  return agent.interacting ? `Interação · ${label}` : label
}

export function runtimeErrorMessage(error: unknown, fallback: string) {
  if (typeof error === 'string') return error.trim() || fallback
  if (!error || typeof error !== 'object' || !('message' in error)) return fallback
  const message = String((error as { message?: unknown }).message || '').trim()
  return message || fallback
}

// The agent pool is global: every open project shares the same Supervisors and
// Workers. An agent busy with another project's task therefore has to say so,
// or this panel reports "0 available" beside cards that all look idle to the
// operator reading it from the project that is *not* running (adr/ADR-0044).
//
// Only the other project's identity is exposed. What its task is belongs to
// that project's own surfaces.
// The project this agent is working for, whichever it is. Prefer the agent-level
// attribution: a Supervisor spends most of a request between observations with
// no lease at all, so reading only the lease left a slot that is demonstrably
// mid-request reported as belonging to nobody.
export function agentProject(agent: DesktopAgentRuntimeAgent) {
  const direct = String(agent.project_id || '').trim()
  if (direct) return direct
  const sponsoredTask = agent.task || (agent.occupied || agent.keep_flowing_active ? agent.last_task : undefined)
  return String(sponsoredTask?.project_id || '').trim()
}

export function foreignProject(agent: DesktopAgentRuntimeAgent, projectPath: string) {
  const owner = agentProject(agent)
  if (!owner || !projectPath || owner === projectPath) return ''
  return owner
}

// What the slot is engaged with, rather than what it holds a lease on this
// instant. Rendering the lease alone made the task row appear and disappear on
// every observation cycle for the whole length of a request.
export function engagedTask(agent: DesktopAgentRuntimeAgent) {
  if (agent.task) return agent.task
  return agent.occupied || agent.keep_flowing_active ? agent.last_task : undefined
}

export function projectLabel(projectPath: string) {
  const segments = projectPath.split('/').filter(Boolean)
  return segments[segments.length - 1] || projectPath
}

export function interactionBounds(host: HTMLElement) {
  const bounds = elementBounds(host)
  const detail = host.closest('.agent-runtime-detail') as HTMLElement | null
  if (!detail) return bounds
  const clip = elementBounds(detail)
  const left = Math.max(bounds.x, clip.x)
  const top = Math.max(bounds.y, clip.y)
  const right = Math.min(bounds.x + bounds.width, clip.x + clip.width)
  const bottom = Math.min(bounds.y + bounds.height, clip.y + clip.height)
  if (right <= left || bottom <= top) return { x: clip.x, y: clip.y, width: 1, height: 1 }
  return { x: left, y: top, width: right - left, height: bottom - top }
}

