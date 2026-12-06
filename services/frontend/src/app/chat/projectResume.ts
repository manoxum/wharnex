import { api } from '../../lib/transport/http/api'
import type { WorkspaceChat } from '../../lib/chat'
import type { Session } from '../../types'
import { hydrateWorkspaceMemory } from './workspaceHydration'

type SurfaceRequest = { kind: string; chatId?: string }

/** The chat a project opens on: the one its surface asks for, otherwise the most recent. */
export function resumableChat(chats: WorkspaceChat[], request?: SurfaceRequest) {
  return (request?.kind === 'chat' && request.chatId ? chats.find((chat) => chat.id === request.chatId) : undefined) || chats[0]
}

/**
 * Reopen a project on the session its chat already owns.
 *
 * Creating a session makes the backend rescan the whole project and return its
 * context, which takes seconds on a large tree; a project that already has a
 * chat never uses that new session. `session` is absent when there is nothing
 * to resume, and the caller then creates one.
 */
export async function resumeProjectSession(projectPath: string, request?: SurfaceRequest) {
  const memory = await hydrateWorkspaceMemory(projectPath)
  const chat = resumableChat(memory.active, request)
  let session: Session | undefined
  if (chat) {
    try { session = await api.getSession(chat.sessionId) } catch { session = undefined }
    // A chat filed under another spelling of the path must go through creation, which canonicalizes it.
    if (session?.project_path !== projectPath) session = undefined
  }
  return { memory, session }
}
