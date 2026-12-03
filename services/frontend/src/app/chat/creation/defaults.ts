import { selectPriorityAccount, refreshCliAccountProfiles } from '../../../lib/engine/profiles'
import { freshCliSessionId } from '../../workspace/cli'
import { useEffect } from 'react'
import type { Session } from '../../../types'
import { isCliEngine, loadLastEngine, resolveEngine, saveLastEngine, type PlannerEngine } from '../../../lib/engine'
import { newWorkspaceChat, type WorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import { api } from '../../../lib/transport'
import { initializeCliComposerPanels } from '../../../components/agent/workspace/cli/layout'

/** Restored and selected chats count as engine use, even without reopening the engine menu. */
export function useRememberedChatEngine(chat: WorkspaceChat | undefined, session: Session | undefined) {
  const ownsSession = Boolean(chat && session && chat.sessionId === session.id)
  const engine = ownsSession ? resolveEngine(chat, session?.chat_transport_mode) : loadLastEngine()
  useEffect(() => { if (ownsSession) saveLastEngine(engine) }, [ownsSession, engine])
  return engine
}

export async function prepareNewChat(session: Session | Promise<Session>, engine: PlannerEngine, chatId: string,
  transport: Pick<typeof api, 'setChatTransportMode'> = api) {
  const [createdSession, profiles] = await Promise.allSettled([
    session,
    isCliEngine(engine) ? refreshCliAccountProfiles(engine) : undefined,
  ])
  if (createdSession.status === 'rejected') throw createdSession.reason
  if (profiles.status === 'rejected') throw profiles.reason

  const initial = createdSession.value
  const created = engine === 'manual' ? await transport.setChatTransportMode(initial.id, 'manual') : initial
  const base = newWorkspaceChat(created.id, 'Novo chat', chatId)
  if (!isCliEngine(engine)) return { session: created, chat: base }
  const account = await selectPriorityAccount(engine)
  if (!account) throw new Error('Nenhuma conta tem cota recente elegível. Escolha uma conta manualmente num chat existente ou atualize o consumo.')
  initializeCliComposerPanels(created.project_path, created.id)
  return { session: created, chat: { ...base, engine, cliAccount: account, cliSessionId: freshCliSessionId(engine) } }
}
