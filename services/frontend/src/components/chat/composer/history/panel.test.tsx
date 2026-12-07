import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChatPanel } from '../../panel/ChatPanel'
import { panelRef, typeInComposer, composerText, session, chatActions } from '../../panel/testing/panelTestFixtures'
import { clearEphemeralComposerDrafts } from '../../../../lib/chat/history/workspaceMemory'

afterEach(() => { clearEphemeralComposerDrafts(); vi.restoreAllMocks(); delete window.wharnessDesktop })

it('retains the draft and attachment when the Git review is cancelled', async () => {
  const ref = panelRef()
  const beforeSend = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  const onSend = vi.fn().mockResolvedValue(undefined)
  const view = render(<ChatPanel ref={ref} session={session} items={[]} chats={[]} activeChatId="publication-check" busy={false} attachmentsEnabled onBeforeSend={beforeSend} onSend={onSend} {...chatActions}/>)
  const file = new File(['draft'], 'pending.txt')
  fireEvent.change(view.container.querySelector('input[type=file]')!, { target: { files: [file] } })
  typeInComposer(ref, 'implemente o ajuste', 0)
  const editor = ref.current!.getComposerEditor()!
  fireEvent.keyDown(editor.root, { key: 'Enter' })
  await waitFor(() => expect(beforeSend).toHaveBeenCalledTimes(1))
  expect(onSend).not.toHaveBeenCalled()
  expect(composerText(ref)).toBe('implemente o ajuste')
  expect(screen.getByText('pending.txt')).toBeTruthy()

  fireEvent.keyDown(editor.root, { key: 'Enter' })
  await waitFor(() => expect(onSend).toHaveBeenCalledWith('implemente o ajuste', [file], [], expect.any(Object), 'direct'))
})

it('recalls sent prompts with attachments and returns to the complete current draft', async () => {
  const ref = panelRef()
  const onSend = vi.fn().mockResolvedValue(undefined)
  const view = render(<ChatPanel ref={ref} session={session} items={[]} chats={[]} activeChatId="prompt-history" busy={false} attachmentsEnabled onSend={onSend} {...chatActions} />)
  const editor = ref.current!.getComposerEditor()!
  vi.spyOn(editor, 'getBounds').mockImplementation(() => ({ top: 0, bottom: 20, left: 0, right: 0, height: 20, width: 0 }))
  const sentFile = new File(['old bytes'], 'old.txt', { type: 'text/plain' })
  fireEvent.change(view.container.querySelector('input[type=file]')!, { target: { files: [sentFile] } })
  typeInComposer(ref, 'primeiro prompt', 0)
  fireEvent.keyDown(editor.root, { key: 'Enter' })
  await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1))
  const draftFile = new File(['draft bytes'], 'draft.txt')
  fireEvent.change(view.container.querySelector('input[type=file]')!, { target: { files: [draftFile] } })
  typeInComposer(ref, 'rascunho atual', 3)
  fireEvent.keyDown(editor.root, { key: 'ArrowUp' })
  expect(composerText(ref)).toBe('rascunho atual')
  fireEvent.keyDown(editor.root, { key: 'ArrowUp' })
  await waitFor(() => expect(composerText(ref)).toBe('primeiro prompt'))
  expect(screen.getByText('old.txt')).toBeTruthy()
  expect(screen.queryByText('draft.txt')).toBeNull()
  fireEvent.keyDown(editor.root, { key: 'ArrowDown' })
  await waitFor(() => expect(composerText(ref)).toBe('rascunho atual'))
  expect(screen.getByText('draft.txt')).toBeTruthy()
  expect(editor.getSelection()?.index).toBe(3)
  expect(onSend).toHaveBeenCalledTimes(1)
})

it('does not replace a draft if a historical attachment is missing', async () => {
  const ref = panelRef()
  render(<ChatPanel ref={ref} session={session} items={[{ id: 'lost', role: 'user', text: 'old', attachments: [{ name: 'lost.txt', size: 10 }] }]} chats={[]} activeChatId="missing-history" busy={false} onSend={async () => undefined} {...chatActions} />)
  const editor = ref.current!.getComposerEditor()!
  vi.spyOn(editor, 'getBounds').mockImplementation(() => ({ top: 0, bottom: 20, left: 0, right: 0, height: 20, width: 0 }))
  typeInComposer(ref, 'keep my draft', 0)
  fireEvent.keyDown(editor.root, { key: 'ArrowUp' })
  fireEvent.keyDown(editor.root, { key: 'ArrowUp' })
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('lost.txt'))
  expect(composerText(ref)).toBe('keep my draft')
})
