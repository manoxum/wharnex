import { describe, expect, it, vi } from 'vitest'
import type { WorkspaceChat } from '../../chat'
import { submitCliComposerMessage } from './cliSubmission'

function input(attachments: File[]) {
  const written: string[] = []
  return {
    written, attachments, message: 'Veja estes anexos', projectFiles: [],
    chat: { id: 'chat-a', engine: 'codex', cliTerminalId: 'pty-a' } as WorkspaceChat,
    session: { id: 's', project_path: '/project', context: {} },
    currentTerminalId: () => 'pty-a',
    saveAttachment: vi.fn(async (_chat: string, file: { name: string }) => `/stage/${file.name}`),
    persistAttachments: vi.fn(async () => attachments.map((file) => ({ name: file.name, size: file.size, storageRef: `history/${file.name}` }))),
    writeTerminal: vi.fn(async (_id: string, text: string) => { written.push(text) }),
    knownProjects: async () => [], projectTasks: async () => [],
    updateChat: vi.fn(), appendChatItem: vi.fn(), setError: vi.fn(), onAccepted: vi.fn(),
  }
}

describe('native Codex composer attachments', () => {
  it('pastes each image path alone so the CLI attaches it before receiving the prompt', async () => {
    const submission = input([new File(['image'], 'first image.png', { type: 'image/png' }), new File(['image'], 'second.png', { type: 'image/png' })])
    await submitCliComposerMessage(submission)
    expect(submission.written).toEqual([
      '\x1b[200~"/stage/first image.png"\x1b[201~', '\x1b[200~"/stage/second.png"\x1b[201~',
      'Veja estes anexos', '\r',
    ])
    expect(submission.appendChatItem).toHaveBeenCalledOnce()
    expect(submission.appendChatItem.mock.calls[0][2]).toMatchObject({
      text: submission.message,
      attachments: [{ name: 'first image.png', storageRef: 'history/first image.png' }, { name: 'second.png', storageRef: 'history/second.png' }],
    })
    expect(submission.onAccepted).toHaveBeenCalledOnce()
  })

  it('preserves history attachments before sending and fails without a partial terminal submission', async () => {
    const submission = input([new File(['image'], 'proof.png', { type: 'image/png' })])
    submission.persistAttachments.mockRejectedValueOnce(new Error('disk full'))
    await expect(submitCliComposerMessage(submission)).rejects.toThrow('disk full')
    expect(submission.writeTerminal).not.toHaveBeenCalled()
    expect(submission.appendChatItem).not.toHaveBeenCalled()
    expect(submission.setError).toHaveBeenCalledWith(expect.stringContaining('disk full'))
  })

  it('pastes text content natively and keeps binary documents as file references', async () => {
    const text = 'linha do documento\n'.repeat(100)
    const submission = input([new File([text], 'Pasted Text.txt', { type: 'text/plain' }), new File(['pdf'], 'report.pdf', { type: 'application/pdf' })])
    await submitCliComposerMessage(submission)
    expect(submission.saveAttachment).toHaveBeenCalledTimes(1)
    expect(submission.saveAttachment.mock.calls[0][1].name).toBe('report.pdf')
    expect(submission.written[0]).toContain(text)
    expect(submission.written[0].startsWith('\x1b[200~')).toBe(true)
    expect(submission.written.join('')).toContain('/stage/report.pdf')
    expect(submission.written.join('')).not.toContain('/stage/Pasted Text.txt')
  })

  it('does not turn native image attention into a file-path instruction', async () => {
    const submission = input([new File(['image'], 'image.png', { type: 'image/png' })])
    submission.message = 'Veja @{[see]upload|image.png}'
    await submitCliComposerMessage(submission)
    expect(submission.written[1]).toContain('image.png')
    expect(submission.written[1]).not.toContain('/stage/')
    expect(submission.written[1]).toContain('[Image #1]')
  })
  it('maps attention to the correct image number across a mixed attachment list', async () => {
    const submission = input([new File(['one'], 'first.png', { type: 'image/png' }), new File(['text'], 'notes.txt', { type: 'text/plain' }), new File(['two'], 'second.png', { type: 'image/png' })])
    submission.message = 'Veja @{[see]upload|second.png}'
    await submitCliComposerMessage(submission)
    expect(submission.written.at(-2)).toContain('"second.png", identificado como [Image #2]')
  })
})
