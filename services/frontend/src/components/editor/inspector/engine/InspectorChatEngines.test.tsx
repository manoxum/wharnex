import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ComponentProps } from 'react'
import { InspectorChatEngines } from './InspectorChatEngines'

const surface = vi.hoisted(() => vi.fn())
vi.mock('./InspectorEngineSurface', () => ({ InspectorEngineSurface: (props: unknown) => { surface(props); return null } }))

describe('chat engine binding', () => {
  it('uses the owning chat URL and refuses a session from the outgoing chat', () => {
    const props = { visible: true, globallySuspended: false, session: { id: 'old' }, chats: [
      { id: 'a', sessionId: 'a-session', chatgptUrl: 'https://chatgpt.com/c/a' },
      { id: 'b', sessionId: 'b-session', chatgptUrl: 'https://chatgpt.com/c/b' },
    ], chat: { id: 'b' } } as ComponentProps<typeof InspectorChatEngines>
    const { rerender } = render(<InspectorChatEngines {...props}/>)
    expect(surface).toHaveBeenLastCalledWith(expect.objectContaining({ chatgptUrl: 'https://chatgpt.com/c/b', sessionBound: false }))
    rerender(<InspectorChatEngines {...props} session={{ ...props.session, id: 'b-session' }}/>)
    expect(surface).toHaveBeenLastCalledWith(expect.objectContaining({ chatgptUrl: 'https://chatgpt.com/c/b', sessionBound: true }))
    rerender(<InspectorChatEngines {...props} chat={undefined}/>)
    expect(surface).toHaveBeenLastCalledWith(expect.objectContaining({ sessionBound: false }))
    expect(surface.mock.calls.at(-1)?.[0].activeChat).toBeUndefined()
  })
})
