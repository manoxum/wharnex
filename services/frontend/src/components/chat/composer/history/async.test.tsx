import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChatPanel } from '../../panel/ChatPanel'
import { panelRef, typeInComposer, composerText, session, chatActions } from '../../panel/testing/panelTestFixtures'
import { clearEphemeralComposerDrafts } from '../../../../lib/chat/history/workspaceMemory'
import type { ChatItem } from '../../../../types'

afterEach(() => { clearEphemeralComposerDrafts(); vi.restoreAllMocks(); delete window.wharnessDesktop })
const history: ChatItem[] = [{ id: 'one', role: 'user', text: 'older', attachments: [{ name: 'one.txt', size: 1, storageRef: 'one' }] },
  { id: 'two', role: 'user', text: 'newer', attachments: [{ name: 'two.txt', size: 1, storageRef: 'two' }] }]

function setup(chatId: string) {
  const resolvers = new Map<string, (value: { name: string; contentBase64: string }) => void>()
  const read = vi.fn(({ storageRef }: { storageRef: string }) => new Promise((resolve) => resolvers.set(storageRef, resolve)))
  const persist = vi.fn().mockResolvedValue({ attachments: [] })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { attachments: { read, persist, preview: vi.fn().mockResolvedValue({ kind: 'icon' }) } } })
  const ref = panelRef()
  const props = { session, items: history, chats: [], activeChatId: chatId, busy: false, onSend: async () => undefined, ...chatActions }
  const view = render(<ChatPanel ref={ref} {...props} />)
  const editor = ref.current!.getComposerEditor()!
  vi.spyOn(editor, 'getBounds').mockImplementation(() => ({ top: 0, bottom: 20, left: 0, right: 0, height: 20, width: 0 }))
  typeInComposer(ref, 'current', 0)
  const up = () => fireEvent.keyDown(editor.root, { key: 'ArrowUp' })
  const finish = async (id: string) => {
    await act(async () => { resolvers.get(id)!({ name: `${id}.txt`, contentBase64: btoa(id) }) })
  }
  return { ...view, ref, editor, up, finish, read, props }
}

it('the most recent navigation wins when attachment reads finish out of order', async () => {
  const context = setup('async-history')
  context.up(); context.up(); context.up()
  expect(context.read).toHaveBeenCalledTimes(2)
  await context.finish('one')
  await waitFor(() => expect(composerText(context.ref)).toBe('older'))
  await context.finish('two')
  expect(composerText(context.ref)).toBe('older')
})

it.each(['edit', 'switch'] as const)('a pending history read cannot overwrite a later %s', async (action) => {
  const context = setup(`cancel-${action}`)
  context.up(); context.up()
  if (action === 'edit') typeInComposer(context.ref, 'edited draft', 0)
  else context.rerender(<ChatPanel ref={context.ref} {...context.props} items={[]} activeChatId="other-project-chat" />)
  await context.finish('two')
  expect(composerText(context.ref)).toBe(action === 'edit' ? 'edited draft' : '')
})

it('uses visual line bounds and does not recall history from a wrapped second line', () => {
  const context = setup('wrapped-history')
  typeInComposer(context.ref, 'wrapped content', 8)
  vi.mocked(context.editor.getBounds).mockImplementation((index) => ({ top: index === 0 ? 0 : 20, bottom: 40, left: 0, right: 0, height: 20, width: 0 }))
  context.up(); context.up()
  expect(context.read).not.toHaveBeenCalled()
  expect(composerText(context.ref)).toBe('wrapped content')
})
