import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { NativeSubagentSnapshot } from '../../../lib/engine/subagents'
import { SubagentControl } from './SubagentControl'
const SESSION = '123e4567-e89b-12d3-a456-426614174000'
const read = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/engine/subagents', () => ({ readNativeSubagents: read, subagentMonitorAvailable: () => true }))
afterEach(() => vi.clearAllMocks())
const snapshot: NativeSubagentSnapshot = { observedAt: 1, truncated: false, agents: [
  { id: 'one', parentId: SESSION, name: 'Inspect login', kind: 'explorer', depth: 1, state: 'working', updatedAt: '', truncated: false, model: 'claude-sonnet-5-5', effort: 'high' },
  { id: 'two', parentId: SESSION, name: 'Review tests', kind: 'reviewer', depth: 1, state: 'completed', updatedAt: '', truncated: false },
] }

it.each(['codex', 'claude'] as const)('shows working counts and follows a selected %s transcript as literal text', async (engine) => {
  read.mockImplementation(async (query) => ({ ...snapshot, ...(query.agentId ? { transcript: { agentId: query.agentId, truncated: false, messages: [{ role: 'assistant', text: '<script>literal transcript</script>' }] } } : {}) }))
  const { unmount } = render(<SubagentControl engine={engine} sessionId={SESSION}/>)
  fireEvent.click(await screen.findByRole('button', { name: 'Subagentes: 1 a trabalhar' }))
  expect(await screen.findByRole('dialog', { name: 'Subagentes da sessão' })).toBeTruthy()
  expect(screen.getByText('Concluído · reviewer')).toBeTruthy()
  expect(screen.getByText('claude-sonnet-5-5 · high')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Acompanhar Inspect login' }))
  expect(await screen.findByRole('dialog', { name: 'Inspect login' })).toBeTruthy()
  expect(await screen.findByText('<script>literal transcript</script>')).toBeTruthy()
  expect(document.querySelector('script')).toBeNull()
  expect(read).toHaveBeenCalledWith({ engine, accountId: 'default', sessionId: SESSION, agentId: 'one' })
  fireEvent.click(screen.getByRole('button', { name: 'Acompanhar Review tests' }))
  await waitFor(() => expect(read).toHaveBeenLastCalledWith({ engine, accountId: 'default', sessionId: SESSION, agentId: 'two' }))
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  unmount()
})

it('does not read another session while the CLI identity is unavailable', () => {
  const { unmount } = render(<SubagentControl engine="codex"/>)
  fireEvent.click(screen.getByRole('button', { name: 'Subagentes: a aguardar estado' }))
  expect(screen.getByText('Aguarde a CLI identificar a sessão nativa.')).toBeTruthy()
  expect(read).not.toHaveBeenCalled()
  unmount()
})

it('updates the count on native completion and marks failed refreshes as unavailable', async () => {
  read.mockResolvedValue(snapshot)
  const { unmount } = render(<SubagentControl engine="codex" sessionId={SESSION}/>)
  await screen.findByRole('button', { name: 'Subagentes: 1 a trabalhar' })
  read.mockResolvedValue({ ...snapshot, agents: snapshot.agents.map((agent) => ({ ...agent, state: 'completed' })) })
  act(() => window.dispatchEvent(new Event('focus')))
  await screen.findByRole('button', { name: 'Subagentes: 0 a trabalhar' })
  read.mockRejectedValue(new Error('Native read unavailable'))
  act(() => window.dispatchEvent(new Event('focus')))
  fireEvent.click(await screen.findByRole('button', { name: 'Subagentes: a aguardar estado' }))
  expect(screen.getByText('Native read unavailable')).toBeTruthy()
  unmount()
})
