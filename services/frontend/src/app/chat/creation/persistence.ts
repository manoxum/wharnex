import { durableWorkspaceChat, loadWorkspaceChats, saveWorkspaceChats, type WorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import { api } from '../../../lib/transport'

/** Commit the new record before publishing it and merge with the latest local peers. */
export async function persistNewWorkspaceChat(projectPath: string, chat: WorkspaceChat, {
  memory = [], write = api.saveWorkspaceChat,
}: {
  memory?: WorkspaceChat[]
  write?: (record: ReturnType<typeof durableWorkspaceChat>) => Promise<unknown>
} = {}) {
  await write(durableWorkspaceChat(projectPath, chat))
  const stored = loadWorkspaceChats(projectPath)
  const peers = stored.length ? stored : memory
  const next = [chat, ...peers.filter((peer) => peer.id !== chat.id)].slice(0, 30)
  saveWorkspaceChats(projectPath, next)
  return next
}
