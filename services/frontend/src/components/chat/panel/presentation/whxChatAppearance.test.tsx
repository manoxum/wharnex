import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChatPanel } from '../ChatPanel'
import { chatActions, session, panelRef, typeInComposer } from '../testing/panelTestFixtures'
import { api } from '../../../../lib/transport/http/api'
import { clearEphemeralComposerDrafts } from '../../../../lib/chat/history/workspaceMemory'

afterEach(() => { vi.restoreAllMocks(); clearEphemeralComposerDrafts() })
it.each(['whx', 'manual', 'codex', 'claude'] as const)('scopes the visual refinement to WHX, current engine=%s', engine => {
  vi.spyOn(api,'knownProjects').mockResolvedValue({projects:[]} as never)
  const view = render(<ChatPanel session={session} items={[]} chats={[]} activeChatId="scope" engine={engine === 'manual' ? 'whx' : engine} resolvedEngine={engine} busy={false} onSend={vi.fn()} {...chatActions}/>)
  expect(view.container.querySelector('[data-whx-chat]') !== null).toBe(engine === 'whx')
})
it('retains notice disclosure and the ordinary WHX composer submission', async () => {
  vi.spyOn(api,'knownProjects').mockResolvedValue({projects:[]} as never)
  const send = vi.fn().mockResolvedValue(undefined), ref = panelRef()
  const view = render(<ChatPanel ref={ref} session={session} items={[{id:'notice',role:'harness',source:'wharness',presentation:'notice',text:'Verification completed. The project remains available.',meta:'Verification'}]} chats={[]} activeChatId="whx-visual" engine="whx" busy={false} onSend={send} {...chatActions}/>)
  const notice = view.container.querySelector('details')!
  fireEvent.click(notice.querySelector('summary')!)
  expect(notice.querySelector('.notice-content')?.textContent).toContain('Verification completed')
  typeInComposer(ref,'Review the changes',18)
  fireEvent.submit(view.container.querySelector('form.composer')!)
  await waitFor(() => expect(send).toHaveBeenCalledOnce())
  expect(send.mock.calls[0][0]).toBe('Review the changes')
  expect(screen.getByText('Verification')).toBeTruthy()
})
