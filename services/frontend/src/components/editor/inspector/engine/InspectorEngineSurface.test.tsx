import { useEffect } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InspectorEngineSurface } from './InspectorEngineSurface'

const mounted = vi.fn()
vi.mock('../../../engine/CliTerminal', () => ({ CliTerminal: (props: { accountId?: string }) => { useEffect(() => { mounted(props.accountId) }, []); return <div data-testid="cli-terminal"/> } }))
vi.mock('../../../chatgpt/surface/ChatGPTDesktopPane', () => ({ ChatGPTDesktopPane: () => null }))
afterEach(() => { cleanup(); mounted.mockClear() })

const props = (cliAccount: string) => ({
  visible: true, globallySuspended: false, busy: false, session: { id: 's', project_path: '/p', context: { manifest: { sha256: '' } } } as never, manualPrompt: '',
  activeChat: { id: 'chat', title: 'Chat', engine: 'codex', cliAccount } as never,
  onChatGPTURL: () => true, onPlanFile: async () => '', onBundleFile: async () => '',
})

describe('CLI engine surface', () => {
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
