import { agentsBridge } from './testing'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AgentRuntimeDrawer } from '../AgentRuntimeDrawer'

const dialog = vi.hoisted(() => ({ confirm: vi.fn(async () => true) }))
vi.mock('../../../../lib/desktop/bridge/appDialog', () => ({ confirmDialog: dialog.confirm }))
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
vi.mock('../../../../lib/agent/automationHolds', async (original) => ({ ...(await original<object>()), automationHoldsApi: holds.api }))

class TestResizeObserver {
  observe() {}
  disconnect() {}
  unobserve() {}
}

describe('runtime capacity and memory presentation', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', TestResizeObserver))
  afterEach(() => { delete window.wharnessDesktop; vi.unstubAllGlobals(); vi.restoreAllMocks() })
it('lists runtime instances, exposes task details and scales workers', async () => {
    const agents = agentsBridge()
    window.wharnessDesktop = { agents } as unknown as NonNullable<Window['wharnessDesktop']>

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)
    expect(await screen.findByText('Worker 1')).toBeTruthy()
    fireEvent.click(screen.getByText('Worker 1'))
    expect(screen.getByText(/AWAIT_RESPONSE · task-1/)).toBeTruthy()
    expect(screen.getByText('RUNNING', { selector: '.agent-runtime-detail dd' })).toBeTruthy()
    expect(screen.getByText('WebContents #11 · PID 2011')).toBeTruthy()
    expect(screen.getByText('340 MiB', { selector: '.agent-runtime-detail dd' })).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: /Runtime/ }))
    expect(screen.getByText('Total Workers').parentElement?.textContent).toContain('340 MiB')
    expect(screen.getByText('Total Supervisores').parentElement?.textContent).toContain('220 MiB')
    expect(screen.getByText('Total Agent').parentElement?.textContent).toContain('560 MiB')
    expect(screen.getByText('Desktop').parentElement?.textContent).toContain('420 MiB')
    expect(screen.getByText('Total', { selector: '.agent-runtime-memory-summary dt' }).parentElement?.textContent).toContain('980 MiB')

    fireEvent.click(screen.getByRole('tab', { name: /Políticas/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir workers' }))
    await waitFor(() => expect(agents.setWorkerCount).toHaveBeenCalledWith(5))
  })

it('marks an agent occupied with another project and names that project', async () => {
    window.wharnessDesktop = { agents: agentsBridge() } as unknown as NonNullable<Window['wharnessDesktop']>

    render(<AgentRuntimeDrawer projectPath="/home/op/beta" onClose={() => undefined} />)

    expect(await screen.findByText('Outro projeto · alpha')).toBeTruthy()
    const elsewhere = screen.getByText('noutro projeto').parentElement?.querySelector('dd')
    expect(elsewhere?.textContent).toBe('1')
  })

it('does not mark an agent running this project’s own work', async () => {
    window.wharnessDesktop = { agents: agentsBridge() } as unknown as NonNullable<Window['wharnessDesktop']>

    render(<AgentRuntimeDrawer projectPath="/home/op/alpha" onClose={() => undefined} />)

    expect(await screen.findByText('Worker 1')).toBeTruthy()
    expect(screen.queryByText(/Outro projeto ·/)).toBeNull()
    const elsewhere = screen.getByText('noutro projeto').parentElement?.querySelector('dd')
    expect(elsewhere?.textContent).toBe('0')
  })

  // The operator reading this panel is looking for the conversation, not for
  // the opaque string that addresses it — and having found it, wants to be in
  // it rather than to go hunting for it in the chat list.
})
