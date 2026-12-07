import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/transport/http/api'
import type { AttentionRecord, Session } from '../../types'
import type { WorkspaceChat } from '../../lib/chat/history/workspaceMemory'
import { attentionSessionFrom } from './attentionSession'

const ATTENTION_REFRESH_INTERVAL_MS = 15_000

type Params = {
  session?: Session
  chats: WorkspaceChat[]
  activeChatId: string
  activeChatOwnsSession: boolean
}

export function useWorkspaceAttention({ session, chats, activeChatId, activeChatOwnsSession }: Params) {
  const [attentionSessions, setAttentionSessions] = useState<Record<string, Session | undefined>>({})
  const projectPath = session?.project_path
  const latest = useRef({ session, chats, activeChatId })
  latest.current = { session, chats, activeChatId }

  useEffect(() => {
    if (!session || !activeChatOwnsSession || !activeChatId) return
    setAttentionSessions((current) => current[activeChatId] === session ? current : { ...current, [activeChatId]: session })
  }, [activeChatId, activeChatOwnsSession, session])

  useEffect(() => {
    if (!projectPath) {
      setAttentionSessions({})
      return
    }
    let cancelled = false
    let refreshing = false
    const refresh = async () => {
      const { session } = latest.current
      if (refreshing || session?.project_path !== projectPath) return
      refreshing = true
      try {
        // One compact request for the whole project, not one full Session per
        // chat. Those payloads are 1-2 MB each (context manifests, pending
        // patches, artifact inventories), so a workspace with many chats pulled
        // and parsed tens of megabytes per poll — enough to block the
        // renderer's main thread until the window was killed and restarted.
        let snapshot: { records: AttentionRecord[] }
        try { snapshot = await api.workspaceAttention(session.project_path) }
        catch { return }

        const { session: liveSession, chats, activeChatId } = latest.current
        if (cancelled || liveSession?.project_path !== projectPath) return
        setAttentionSessions(projectAttentionSessions(chats, activeChatId, liveSession, snapshot.records))
      } finally { refreshing = false }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), ATTENTION_REFRESH_INTERVAL_MS)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [projectPath])

  return { attentionSessions }
}

function projectAttentionSessions(chats: WorkspaceChat[], activeChatId: string, session: Session, records: AttentionRecord[]) {
  const bySession = new Map(records.map(record => [record.session_id, record]))
  return Object.fromEntries(chats.map(chat => {
    if (chat.id === activeChatId && chat.sessionId === session.id) return [chat.id, session] as const
    const record = bySession.get(chat.sessionId)
    return [chat.id, record ? attentionSessionFrom(record, session.project_path) : undefined] as const
  }))
}
