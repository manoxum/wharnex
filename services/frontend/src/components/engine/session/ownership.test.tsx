import { act, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Session } from '../../../types'
import { CliTerminal } from '../CliTerminal'
const capture = vi.hoisted(() => ({ metadata: vi.fn<(query: unknown) => () => void>(() => () => {}), connected: undefined as undefined | ((status: string) => void) }))
vi.mock('./useNativeSessionMetadata', () => ({ useNativeSessionMetadata: capture.metadata }))
vi.mock('../../terminal/workspace/InteractiveTerminal', () => ({ InteractiveTerminal: ({ onStatusChange }: { onStatusChange: (status: string) => void }) => { capture.connected = onStatusChange; return null } }))
vi.mock('../../../lib/engine/work', () => ({ useCliWorkObserver: () => ({ state: 'idle' }) }))
vi.mock('../work', () => ({ CliWorkCompletion: () => null }))
it('a new PTY cannot adopt another chat’s process while waiting for its own native identity', () => {
  const props = { chatId: 'fresh', session: { id: 'backend', project_path: '/project' } as Session, engine: 'codex' as const, onTerminalId: vi.fn(), onError: vi.fn() }
  const view = render(<CliTerminal {...props}/>)
  act(() => { capture.connected?.('connected') })
  view.rerender(<CliTerminal {...props} terminalId="new-pty" sessionStarted/>)
  expect(capture.metadata.mock.calls.at(-1)?.[0]).toMatchObject({ pinned: false, discoverActive: false })
})

it('does not use a project-wide active session lookup when reconnecting an unused PTY', () => {
  render(<CliTerminal chatId="fresh" title="Novo chat" session={{ id: 'backend', project_path: '/project' } as Session}
    engine="codex" terminalId="pty_fresh" sessionStarted onTerminalId={vi.fn()} onError={vi.fn()}/>)
  act(() => { capture.connected?.('connected') })
  expect(capture.metadata.mock.calls.at(-1)?.[0]).toMatchObject({ pinned: false, discoverActive: false })
})
