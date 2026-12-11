import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useConversationOverflow } from './useConversationOverflow'

const chats = [{ id: 'first' }, { id: 'second' }]
function Strip({ wide }: { wide: boolean }) {
  const overflow = useConversationOverflow(chats)
  return <><div key={String(wide)} ref={overflow.chatTabsRef} data-width={wide ? 300 : 100}>
    {chats.map(chat => <div key={chat.id} className="chat-tab-group" data-chat-id={chat.id}/>)}
  </div><output aria-label="Hidden conversations">{overflow.hiddenChatIds.join(',')}</output></>
}

afterEach(() => vi.restoreAllMocks())
it('rebinds overflow observation when pane layout replaces the strip with unchanged chats', async () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    const left = this.dataset.chatId === 'second' ? 120 : 0
    const width = Number(this.dataset.width) || 80
    return { x: left, y: 0, left, right: left + width, top: 0, bottom: 30, width, height: 30, toJSON: () => ({}) }
  })
  const view = render(<Strip wide={false}/>)
  await waitFor(() => expect(screen.getByLabelText('Hidden conversations').textContent).toBe('second'))
  view.rerender(<Strip wide/>)
  await waitFor(() => expect(screen.getByLabelText('Hidden conversations').textContent).toBe(''))
})

it('measures the committed strip even when animation frames cannot run', () => {
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    const left = this.dataset.chatId === 'second' ? 120 : 0
    const width = Number(this.dataset.width) || 80
    return { x: left, y: 0, left, right: left + width, top: 0, bottom: 30, width, height: 30, toJSON: () => ({}) }
  })
  render(<Strip wide={false}/>)
  expect(screen.getByLabelText('Hidden conversations').textContent).toBe('second')
})
