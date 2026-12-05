import { useEffect } from 'react'
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ComponentProps } from 'react'
import type { Session } from '../../../../types'
import type { WorkspaceChat } from '../../../../lib/chat/history/workspaceMemory'
import { Inspector } from '../Inspector'

const mounted = vi.fn()
vi.mock('../../../../lib/desktop/bridge/desktop', () => ({ isDesktop: () => false }))
vi.mock('../../../engine/CliTerminal', () => ({ CliTerminal: () => { useEffect(() => { mounted() }, []); return <div data-testid="owned-codex-terminal"/> } }))
vi.mock('../../../chatgpt/surface/ChatGPTDesktopPane', () => ({ ChatGPTDesktopPane: () => <div data-testid="embedded-browser"/> }))

it('mounts the owned CLI in the local browser and retains it across protocol chats', async () => {
  const session: Session = { id: 'session-a', project_path: '/project', state: 'planned', execution_mode: 'protected', automation_mode: 'manual', created_at: '2026-12-04', context: { id: 'ctx', manifest: { id: 'ctx', project_root: '/project', files: [], excluded: [], sha256: 'sha', text_truncated: false } } }
  const cli: WorkspaceChat = { id: 'cli', title: 'Codex', engine: 'codex', sessionId: session.id, createdAt: '2026-12-04', updatedAt: '2026-12-04' }
  const protocol: WorkspaceChat = { ...cli, id: 'protocol', title: 'WHX', engine: 'whx' }
  const props: ComponentProps<typeof Inspector> = { session, chat: cli, chats: [cli, protocol], events: [], manualPrompt: '', busy: false, activeTab: 'chatgpt', onChatGPTURL: () => true, onExecute: async () => {}, onManualPlan: async () => {}, onPlanFile: async () => '', onBundleFile: async () => '', onSession: () => {} }
  const view = render(<Inspector {...props}/>)
  await screen.findByTestId('owned-codex-terminal')
  expect(screen.queryByText('BROWSER MODE')).toBeNull()
  expect(screen.queryByTestId('embedded-browser')).toBeNull()
  view.rerender(<Inspector {...props} chat={props.chats![1]}/>)
  expect(view.container.querySelector('[data-cli-chat="cli"]')?.hasAttribute('hidden')).toBe(true)
  expect(screen.queryByTestId('embedded-browser')).toBeNull()
  view.rerender(<Inspector {...props}/>)
  expect(view.container.querySelector('[data-cli-chat="cli"]')?.hasAttribute('hidden')).toBe(false)
  expect(mounted).toHaveBeenCalledOnce()
})
