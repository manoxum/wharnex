import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { clearEphemeralComposerDrafts } from '../../../../lib/chat/history/workspaceMemory'
import { ChatPanel } from '../ChatPanel'
import { chatActions, composerText, panelRef, session, typeInComposer } from './panelTestFixtures'

afterEach(clearEphemeralComposerDrafts)

function pending<Value>() {
  let resolve!: (value: Value) => void
  const promise = new Promise<Value>(finish => { resolve = finish })
  return { promise, resolve }
}

it('queues Enter and reserves Ctrl+Enter for an immediate comment while a task is active', async () => {
  const request = pending<void>()
  const comment = pending<void>()
  const onComment = vi.fn(() => comment.promise)
  const onSend = vi.fn(() => request.promise)
  const ref = panelRef()
  const view = render(
    <ChatPanel ref={ref} session={{ ...session, pending_manual_request_ids: ['req-active'], last_manual_prompt: 'prompt' }} items={[]} chats={[]} activeChatId="chat-1" busy={false} requestMode="plan_first" taskInFlight onComment={onComment} onSend={onSend} {...chatActions} />,
  )
  const editor = view.container.querySelector('.composer-rich-editor')!
  expect(screen.getByText(/Ctrl\+Enter comenta/)).toBeTruthy()
  expect(screen.getByText(/Enter adiciona à fila · Ctrl\+Enter envia comentário/)).toBeTruthy()

  typeInComposer(ref, 'fica para a próxima request principal', 'fica para a próxima request principal'.length)
  fireEvent.keyDown(editor, { key: 'Enter' })
  await waitFor(() => expect(onSend).toHaveBeenCalledWith('fica para a próxima request principal', [], [], { context: false, prompt: true, result: false, error: false }, 'plan_first'))
  expect(onComment).not.toHaveBeenCalled()
  await waitFor(() => expect(composerText(ref)).toBe(''))
  request.resolve()

  typeInComposer(ref, 'mantenha também o teste de regressão', 'mantenha também o teste de regressão'.length)
  fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true })
  await waitFor(() => expect(onComment).toHaveBeenCalledWith('mantenha também o teste de regressão', []))
  expect(onSend).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(composerText(ref)).toBe(''))
  comment.resolve()
})

it('keeps a newer draft and sends only the original text while confirmation is pending', async () => {
  const confirmation = pending<boolean>()
  const onBeforeSend = vi.fn(() => confirmation.promise)
  const onSend = vi.fn(async () => undefined)
  const ref = panelRef()
  const view = render(<ChatPanel ref={ref} session={session} items={[]} chats={[]} activeChatId="chat-1" busy={false} onBeforeSend={onBeforeSend} onSend={onSend} {...chatActions} />)
  const editor = view.container.querySelector('.composer-rich-editor')!

  typeInComposer(ref, 'pedido original', 'pedido original'.length)
  fireEvent.keyDown(editor, { key: 'Enter' })
  expect(composerText(ref)).toBe('pedido original')
  typeInComposer(ref, 'novo rascunho', 'novo rascunho'.length)
  fireEvent.keyDown(editor, { key: 'Enter' })
  expect(onBeforeSend).toHaveBeenCalledTimes(1)
  expect(onSend).not.toHaveBeenCalled()

  confirmation.resolve(true)
  await waitFor(() => expect(onSend).toHaveBeenCalledWith('pedido original', [], [], { context: false, prompt: true, result: false, error: false }, 'direct'))
  expect(onSend).toHaveBeenCalledTimes(1)
  expect(composerText(ref)).toBe('novo rascunho')
})
