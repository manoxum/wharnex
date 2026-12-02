import { afterEach, expect, it, vi } from 'vitest'
import type { ChatItem } from '../../../../types'
import { promptEntries, rememberPrompt } from './catalog'

afterEach(() => { delete window.wharnessDesktop })
const item = (id: string, text = 'prompt'): ChatItem => ({ id, text, role: 'user' })
it('keeps duplicate submissions distinct and restores the original File objects', async () => {
  const file = new File(['evidence'], 'proof.txt')
  const older = { ...item('old'), attachments: [{ name: file.name, size: file.size }] }
  rememberPrompt('duplicates', { text: 'prompt', files: [file], projectFiles: ['src/a.ts'], caret: 0 }, [older])
  const newer = { ...older, id: 'new' }
  const entries = promptEntries('duplicates', [older, newer])
  expect(entries.map((entry) => entry.id)).toEqual(['old', 'new'])
  const draft = await entries[1].load()
  expect(draft.files[0]).toBe(file)
  expect(draft.projectFiles).toEqual(['src/a.ts'])
  await expect(entries[0].load()).rejects.toThrow('proof.txt')
})
it('restores durable attachments and excludes generated notices', async () => {
  const read = vi.fn().mockResolvedValue({ name: 'proof.txt', mime: 'text/plain', contentBase64: btoa('evidence') })
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { attachments: { read } } })
  const entries = promptEntries('durable', [
    { ...item('human'), attachments: [{ name: 'proof.txt', size: 8, storageRef: 'chat/proof.txt' }] },
    { ...item('notice'), source: 'wharness' }, { ...item('model'), role: 'harness' },
  ])
  expect(entries).toHaveLength(1)
  const draft = await entries[0].load()
  expect(draft.files[0].name).toBe('proof.txt')
  expect(draft.files[0].size).toBe(8)
  expect(read).toHaveBeenCalledWith({ storageRef: 'chat/proof.txt' })
})
it('does not share pending prompts between projects or chats', () => {
  rememberPrompt('private-chat', { text: 'private', files: [], projectFiles: [], caret: 0 }, [])
  expect(promptEntries('other-chat', [])).toEqual([])
})
