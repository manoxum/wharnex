import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, act } from '@testing-library/react'
import { ChatPanel } from '../ChatPanel'
import { clearEphemeralComposerDrafts } from '../../../../lib/chat/history/workspaceMemory'
import { panelRef, composerText, session, chatActions, typeInComposer } from './panelTestFixtures'
import { decodeComposerTransfer } from '../../composer/clipboard/transfer'

afterEach(() => {
  clearEphemeralComposerDrafts()
  vi.restoreAllMocks()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
})

describe('copy complete composer between chats', () => {
  it('preserves text, rules, attachment bytes and trailing blank lines when pasted at a selection', async () => {
    let clipboard = ''
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async (value: string) => { clipboard = value }) } })
    const source = panelRef()
    const origin = render(<ChatPanel ref={source} session={session} items={[]} chats={[]} activeChatId="copy-source" busy={false} attachmentsEnabled onSend={async () => undefined} {...chatActions}/> )
    const editor = origin.container.querySelector('.composer-rich-editor')!
    fireEvent.paste(editor, { clipboardData: { files: [new File(['image bytes'], 'capture.png', { type: 'image/png' })], items: [] } })
    const reference = composerText(source)
    const text = `Antes\n\n@{[ref]core/src|!auto|+*.ts} ${reference}\n\n`
    typeInComposer(source, text, text.length)
    fireEvent.click(screen.getByRole('button', { name: 'Copiar composer completo' }))
    await waitFor(() => expect(decodeComposerTransfer(clipboard)?.files).toHaveLength(1))
    expect(composerText(source)).toBe(text)
    origin.unmount()

    const destination = panelRef()
    const target = render(<ChatPanel ref={destination} session={session} items={[]} chats={[]} activeChatId="copy-target" busy={false} attachmentsEnabled onSend={async () => undefined} {...chatActions}/> )
    typeInComposer(destination, 'prefix REMOVE suffix', 7)
    act(() => { destination.current?.getComposerEditor()?.setSelection(7, 6, 'user') })
    fireEvent.paste(target.container.querySelector('.composer-rich-editor')!, { clipboardData: { files: [], items: [], getData: (kind: string) => kind === 'text/plain' ? clipboard : '' } })
    expect(composerText(destination)).toBe(`prefix ${text} suffix`)
    expect(target.container.querySelector('[role="alert"]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Copiar composer completo' }))
    await waitFor(() => expect(decodeComposerTransfer(clipboard)?.text).toBe(`prefix ${text} suffix`))
    expect(decodeComposerTransfer(clipboard)?.files[0].size).toBe(11)
  })
})
