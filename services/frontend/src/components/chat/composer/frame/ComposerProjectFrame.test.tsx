import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChatPanel } from '../../panel/ChatPanel'
import { clearEphemeralComposerDrafts } from '../../../../lib/chat/history/workspaceMemory'
import { composerText, panelRef, typeInComposer, session, chatActions } from '../../panel/testing/panelTestFixtures'

afterEach(() => clearEphemeralComposerDrafts())

it('shows project identity only as decoration and restores it when the draft is cleared', () => {
  const ref = panelRef()
  const onSend = vi.fn(async () => undefined)
  const view = render(<ChatPanel ref={ref} session={session} items={[]} chats={[]} activeChatId="watermark" busy={false} onSend={onSend} {...chatActions}/>)
  const watermark = () => view.container.querySelector('.composer-project-watermark')
  expect(watermark()?.textContent).toBe('Trabalhando em demo…')
  expect(watermark()?.getAttribute('aria-hidden')).toBe('true')
  expect(composerText(ref)).toBe('')
  expect(view.container.querySelector('[data-placeholder]')).toBeNull()
  expect(watermark()?.className).toContain('[container-type:size]')
  typeInComposer(ref, 'verificar', 9)
  expect(watermark()).toBeNull()
  expect(screen.getByRole('status', { name: 'Projeto ativo: demo' }).textContent).toContain('A escrever emdemo')
  typeInComposer(ref, '', 0)
  expect(watermark()?.textContent).toBe('Trabalhando em demo…')
  fireEvent.submit(view.container.querySelector('form')!)
  expect(onSend).not.toHaveBeenCalled()
})

it('updates the watermark when the owning project changes', () => {
  const props = { items: [], chats: [], activeChatId: 'project-identity', busy: false, onSend: async () => undefined, ...chatActions }
  const view = render(<ChatPanel {...props} session={session}/>)
  view.rerender(<ChatPanel {...props} session={{ ...session, project_path: '/workspace/another-project/' }}/>)
  expect(view.container.querySelector('.composer-project-watermark')?.textContent).toBe('Trabalhando em another-project…')
})

it('keeps the dedicated TODO placeholder without a project watermark', () => {
  const view = render(<ChatPanel session={session} items={[]} chats={[]} activeChatId="todo-placeholder" busy={false}
    onSend={vi.fn()} composerPlaceholder="Descreva o TODO…" {...chatActions}/>)
  expect(view.container.querySelector('.composer-project-watermark')).toBeNull()
  expect(view.container.querySelector('[data-placeholder="Descreva o TODO…"]')).not.toBeNull()
})
