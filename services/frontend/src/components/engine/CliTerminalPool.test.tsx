import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WorkspaceChat } from '../../lib/chat/history/workspaceMemory'
import type { Session } from '../../types'
import { CliTerminalPool } from './CliTerminalPool'

type TerminalProps = { session: Session; onTerminalId: (id: string) => void; onUsageLimit: (limit: { message: string }) => void; onNativeSession: (metadata: { session_id: string; title: string }) => void }
const rendered = vi.hoisted(() => new Map<string, TerminalProps>())
vi.mock('./CliTerminal', () => ({ CliTerminal: (props: TerminalProps) => {
  rendered.set(props.session.id, props)
  return <div data-testid={props.session.id}/>
} }))
afterEach(() => rendered.clear())
const session = (id: string) => ({ id, project_path: '/project' } as Session)
const chat = (id: string) => ({ id, sessionId: id, engine: 'codex', cliTerminalId: `pty-${id}` } as WorkspaceChat)

describe('CLI terminal ownership', () => {
  it('routes background terminal callbacks to their own chat after a switch', async () => {
    const a = chat('a'), b = chat('b')
    const patchA = vi.fn(), patchB = vi.fn()
    const { rerender } = render(<CliTerminalPool activeChat={a} chats={[a, b]} session={session('a')} visible sessionBound onChatPatch={patchA}/>)
    await screen.findByTestId('a')
    rerender(<CliTerminalPool activeChat={b} chats={[a, b]} session={session('b')} visible sessionBound onChatPatch={patchB}/>)
    await screen.findByTestId('b')
    rendered.get('a')!.onTerminalId('a-reconnected')
    expect(patchA).toHaveBeenCalledWith({ cliTerminalId: 'a-reconnected', cliSessionStarted: true })
    expect(patchB).not.toHaveBeenCalled()
    rendered.get('b')!.onTerminalId('b-reconnected')
    expect(patchB).toHaveBeenCalledWith({ cliTerminalId: 'b-reconnected', cliSessionStarted: true })
  })
  it('refreshes a hidden chat hold without repeating a usage-limit notification', async () => {
    const a = chat('a'), b = chat('b'), patchA = vi.fn()
    const { rerender } = render(<CliTerminalPool activeChat={a} chats={[a, b]} session={session('a')} visible sessionBound onChatPatch={patchA}/>)
    await screen.findByTestId('a')
    const held = { ...a, cliHold: { kind: 'limit' as const, since: 1, message: 'quota' } }
    rerender(<CliTerminalPool activeChat={b} chats={[held, b]} session={session('b')} visible sessionBound onChatPatch={vi.fn()}/>)
    await screen.findByTestId('b')
    rendered.get('a')!.onUsageLimit({ message: 'quota' })
    expect(patchA).not.toHaveBeenCalled()
  })
  it('applies a generated native title to its owning background chat', async () => {
    const a = chat('title-a'), b = { ...chat('title-b'), engine: 'claude' as const }
    const patchA = vi.fn(), patchB = vi.fn()
    const { rerender } = render(<CliTerminalPool activeChat={a} chats={[a, b]} session={session(a.id)} visible sessionBound onChatPatch={patchA}/>)
    await screen.findByTestId(a.id)
    rerender(<CliTerminalPool activeChat={b} chats={[a, b]} session={session(b.id)} visible sessionBound onChatPatch={patchB}/>)
    await screen.findByTestId(b.id)
    rendered.get(a.id)!.onNativeSession({ session_id: 'native-a', title: 'Generated Codex title' })
    expect(patchA).toHaveBeenCalledWith(expect.objectContaining({ title: 'Generated Codex title', cliSessionId: 'native-a', cliResumeRequired: true }))
    expect(patchB).not.toHaveBeenCalled()
    rendered.get(b.id)!.onNativeSession({ session_id: 'native-b', title: 'Generated Claude title' })
    expect(patchB).toHaveBeenCalledWith(expect.objectContaining({ title: 'Generated Claude title', cliSessionId: 'native-b', cliResumeRequired: true }))
  })
})
it('rejects a late quota callback from the old account after the same chat switches profiles', async () => {
  const old = { ...chat('account-switch'), cliAccount: 'old' }
  const patch = vi.fn()
  const view = render(<CliTerminalPool activeChat={old} chats={[old]} session={session(old.id)} visible sessionBound onChatPatch={patch}/>)
  await screen.findByTestId(old.id)
  const previous = rendered.get(old.id)!
  const current = { ...old, cliAccount: 'new', cliHold: undefined }
  view.rerender(<CliTerminalPool activeChat={current} chats={[current]} session={session(old.id)} visible sessionBound onChatPatch={patch}/>)
  previous.onUsageLimit({ message: 'old exhausted account' })
  expect(patch).not.toHaveBeenCalled()
})
