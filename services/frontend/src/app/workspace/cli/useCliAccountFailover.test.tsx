import { renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { WorkspaceChat } from '../../../lib/chat'
import { useCliAccountFailover } from './useCliAccountFailover'

const mocks = vi.hoisted(() => ({ select: vi.fn(), change: vi.fn() }))
vi.mock('../../../lib/engine/profiles', () => ({ selectPriorityAccount: mocks.select }))
vi.mock('./accountSwitch', () => ({ createCliAccountSwitch: () => mocks.change }))

it('switches an exhausted chat once and leaves unknown alternatives on hold', async () => {
  const chat = { id: 'chat', engine: 'codex', sessionId: 'backend', cliSessionId: 'native', cliAccount: 'first',
    cliHold: { kind: 'limit', accountId: 'first', since: 123, message: 'limit' } } as WorkspaceChat
  mocks.select.mockResolvedValue('second')
  const dependencies = { closeTerminal: vi.fn(), transfer: vi.fn(), updateChat: vi.fn() }
  const view = renderHook(() => useCliAccountFailover([chat], '/project', dependencies, vi.fn()))
  await waitFor(() => expect(mocks.change).toHaveBeenCalledExactlyOnceWith('second'))
  view.rerender()
  expect(mocks.select).toHaveBeenCalledTimes(1)
  view.unmount()
})
