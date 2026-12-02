import { useEffect } from 'react'
import type { WorkspaceChat } from '../../../../lib/chat/history/workspaceMemory'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InspectorEngineSurface } from './InspectorEngineSurface'

const mounted = vi.fn()
vi.mock('../../../engine/CliTerminal', () => ({ CliTerminal: (props: { accountId?: string }) => { useEffect(() => { mounted(props.accountId) }, []); return <div data-testid="cli-terminal"/> } }))
vi.mock('../../../chatgpt/surface/ChatGPTDesktopPane', () => ({ ChatGPTDesktopPane: () => null }))
afterEach(() => { cleanup(); mounted.mockClear() })

const props = (cliAccount: string) => ({
  visible: true, globallySuspended: false, busy: false, session: { id: 's', project_path: '/p', context: { manifest: { sha256: '' } } } as never, manualPrompt: '',
  activeChat: { id: 'chat', title: 'Chat', engine: 'codex', cliAccount, sessionId: 's' } as WorkspaceChat,
  onChatGPTURL: () => true, onPlanFile: async () => '', onBundleFile: async () => '',
})

describe('CLI engine surface', () => {
  it('keeps each chat terminal mounted when switching away and back', async () => {
    const first = { ...props('default'), activeChat: { ...props('default').activeChat, id: 'a' } }
    const second = { ...props('default'), activeChat: { ...props('default').activeChat, id: 'b' } }
    const { rerender } = render(<InspectorEngineSurface {...first}/>)
    await screen.findByTestId('cli-terminal')
    expect(mounted).toHaveBeenCalledTimes(1)
    rerender(<InspectorEngineSurface {...second}/>)
    await screen.findAllByTestId('cli-terminal')
    expect(mounted).toHaveBeenCalledTimes(2)
    rerender(<InspectorEngineSurface {...first}/>)
    await screen.findAllByTestId('cli-terminal')
    expect(mounted).toHaveBeenCalledTimes(2)
  })

  it('preserves the terminal when its surface is temporarily hidden', async () => {
    const { rerender } = render(<InspectorEngineSurface {...props('default')}/>)
    await screen.findByTestId('cli-terminal')
    rerender(<InspectorEngineSurface {...props('default')} visible={false}/>)
    rerender(<InspectorEngineSurface {...props('default')}/>)
    await screen.findByTestId('cli-terminal')
    expect(mounted).toHaveBeenCalledTimes(1)
  })

  it('keeps CLI screens across a protocol chat and removes closed chats', async () => {
    const first = props('default')
    const other = { ...first.activeChat, id: 'whx', engine: 'whx' as const }
    const chats = [first.activeChat, other]
    const { container, rerender } = render(<InspectorEngineSurface {...first} chats={chats}/>)
    await screen.findByTestId('cli-terminal')
    rerender(<InspectorEngineSurface {...first} activeChat={other} chats={chats}/>)
    expect(container.querySelector('[data-cli-chat="chat"]')?.hasAttribute('hidden')).toBe(true)
    rerender(<InspectorEngineSurface {...first} chats={chats}/>)
    expect(mounted).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-cli-chat="chat"]')?.hasAttribute('hidden')).toBe(false)
    rerender(<InspectorEngineSurface {...first} activeChat={other} chats={[other]}/>)
    expect(screen.queryByTestId('cli-terminal')).toBeNull()
  })

  it('keeps residents while another chat session restores without opening a wrong-session PTY', async () => {
    const first = props('default')
    const other = { ...first.activeChat, id: 'other', sessionId: 'restoring' }
    const { rerender } = render(<InspectorEngineSurface {...first}/>)
    await screen.findByTestId('cli-terminal')
    rerender(<InspectorEngineSurface {...first} activeChat={other} sessionBound={false}/>)
    expect(mounted).toHaveBeenCalledTimes(1)
    rerender(<InspectorEngineSurface {...first}/>)
    expect(mounted).toHaveBeenCalledTimes(1)
  })

  it('restarts the terminal when the account changes so the CLI really runs with the new account', async () => {
    const { rerender } = render(<InspectorEngineSurface {...props('default')}/>)
    expect(await screen.findByTestId('cli-terminal')).toBeTruthy()
    expect(mounted).toHaveBeenCalledTimes(1)
    rerender(<InspectorEngineSurface {...props('default')}/>)
    expect(mounted).toHaveBeenCalledTimes(1)
    rerender(<InspectorEngineSurface {...props('account-123e4567-e89b-12d3-a456-426614174000')}/>)
    await screen.findByTestId('cli-terminal')
    expect(mounted).toHaveBeenLastCalledWith('account-123e4567-e89b-12d3-a456-426614174000')
    expect(mounted).toHaveBeenCalledTimes(2)
  })
})
