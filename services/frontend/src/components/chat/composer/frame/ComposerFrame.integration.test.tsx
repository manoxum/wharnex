import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ChatPanel } from '../../panel/ChatPanel'
import { clearEphemeralComposerDrafts } from '../../../../lib/chat/history/workspaceMemory'
import { panelRef, composerText, typeInComposer, session, chatActions } from '../../panel/testing/panelTestFixtures'

afterEach(() => clearEphemeralComposerDrafts())

describe('composer disclosure', () => {
  it('keeps the editor, draft and attachment mounted while only the footer is shown', () => {
    const ref = panelRef()
    const view = render(<ChatPanel ref={ref} session={session} items={[]} chats={[]} activeChatId="fold" busy={false}
      attachmentsEnabled onSend={async () => undefined} {...chatActions}/>)
    const editor = view.container.querySelector('.composer-rich-editor')!
    typeInComposer(ref, 'Rascunho preservado', 20)
    fireEvent.paste(editor, { clipboardData: { files: [new File(['image'], 'capture.png', { type: 'image/png' })], items: [] } })
    const height = view.container.querySelector('form')!.style.height
    fireEvent.click(screen.getByRole('button', { name: 'Recolher composer' }))
    const expand = screen.getByRole('button', { name: 'Expandir composer' })
    expect(expand.getAttribute('aria-expanded')).toBe('false')
    expect(view.container.querySelector('form')!.getAttribute('data-collapsed')).toBe('true')
    expect(view.container.querySelector('form')!.style.height).toBe('auto')
    expect(view.container.querySelector('.composer-rich-editor')).toBe(editor)
    expect(composerText(ref)).toBe('Rascunho preservado @{[see]upload|Prompt 01 · Clipboard 01 · capture.png}')
    fireEvent.click(expand)
    expect(screen.getByRole('button', { name: 'Recolher composer' }).getAttribute('aria-expanded')).toBe('true')
    expect(view.container.querySelector('form')!.style.height).toBe(height)
    expect(view.container.textContent).toContain('capture.png')
    expect(composerText(ref)).toBe('Rascunho preservado @{[see]upload|Prompt 01 · Clipboard 01 · capture.png}')
  })
})
