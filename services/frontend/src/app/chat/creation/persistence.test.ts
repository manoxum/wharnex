import { afterEach, expect, it, vi } from 'vitest'
import { loadWorkspaceChats, newWorkspaceChat, saveWorkspaceChats } from '../../../lib/chat/history/workspaceMemory'
import { persistNewWorkspaceChat } from './persistence'

afterEach(() => localStorage.clear())

it('writes one durable record and preserves peer updates made while creation is pending', async () => {
  const project = '/project'
  const peers = Array.from({ length: 29 }, (_, index) => newWorkspaceChat('peer-session', 'Peer', `peer-${index}`))
  saveWorkspaceChats(project, peers)
  const fresh = newWorkspaceChat('session', 'Novo chat', 'fresh')
  let finish!: () => void
  const write = vi.fn(() => new Promise<void>((resolve) => { finish = resolve }))

  const pending = persistNewWorkspaceChat(project, fresh, { write })
  const changedPeer = { ...peers[0], title: 'Atualizado por outra conversa' }
  saveWorkspaceChats(project, [changedPeer, ...peers.slice(1)])
  finish()

  expect(await pending).toEqual([fresh, changedPeer, ...peers.slice(1)])
  expect(loadWorkspaceChats(project)[0]).toEqual(fresh)
  expect(write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'fresh', session_id: 'session' }))
})

it('keeps local chat state intact when durable creation fails', async () => {
  const project = '/project'
  const saved = newWorkspaceChat('existing', 'Peer', 'peer')
  saveWorkspaceChats(project, [saved])

  await expect(persistNewWorkspaceChat(project, newWorkspaceChat('session', 'Novo chat', 'fresh'),
    { write: vi.fn().mockRejectedValue(new Error('offline')) })).rejects.toThrow('offline')
  expect(loadWorkspaceChats(project)).toEqual([saved])
})

it('preserves the rendered tabs when the local cache is unavailable', async () => {
  const fresh = newWorkspaceChat('session', 'Novo chat', 'fresh')
  const opened = newWorkspaceChat('peer-session', 'Peer', 'peer')
  const write = vi.fn().mockResolvedValue(undefined)
  expect(await persistNewWorkspaceChat('/uncached', fresh, { memory: [opened], write })).toEqual([fresh, opened])
  expect(write).toHaveBeenCalledTimes(1)
})
