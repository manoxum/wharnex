import { selectNewChatAccount, refreshCliAccountProfiles } from '../../../lib/engine/profiles'
import { freshCliSessionId } from '../../workspace/cli'
import { useEffect } from 'react'
import type { Session } from '../../../types'
import { isCliEngine, loadLastCliSettings, loadLastEngine, resolveEngine, saveLastEngine, type PlannerEngine } from '../../../lib/engine'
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

export function newPendingWorkspaceChat(engine: PlannerEngine, chatId: string): WorkspaceChat {
  const pending = newWorkspaceChat('', 'A abrir…', chatId)
  return engine === 'manual' ? pending : { ...pending, engine }
}

export async function prepareNewChat(session: Session | Promise<Session>, engine: PlannerEngine, chatId: string,
  transport: Pick<typeof api, 'setChatTransportMode'> = api) {
  // Account discovery and selection overlap with session creation instead of following it.
  const primary = isCliEngine(engine) ? refreshCliAccountProfiles(engine).then(() => selectNewChatAccount(engine)) : undefined
  const [createdSession, profiles] = await Promise.allSettled([session, primary])
  if (createdSession.status === 'rejected') throw createdSession.reason

  const initial = createdSession.value
  const created = engine === 'manual' ? await transport.setChatTransportMode(initial.id, 'manual') : initial
  const base = newWorkspaceChat(created.id, 'Novo chat', chatId)
  if (!isCliEngine(engine)) return { session: created, chat: base }
  const alternative = engine === 'claude' ? 'codex' : 'claude'
  for (const candidate of [engine, alternative] as const) {
    if (candidate === engine && profiles.status === 'rejected') continue
    if (candidate !== engine) {
      const discovery = await Promise.allSettled([refreshCliAccountProfiles(candidate)])
      if (discovery[0].status === 'rejected') continue
    }
    const account = candidate === engine && profiles.status === 'fulfilled' ? profiles.value : await selectNewChatAccount(candidate)
    const last = loadLastCliSettings(candidate)
    if (!account) continue
    initializeCliComposerPanels(created.project_path, created.id)
    return { session: created, chat: { ...base, engine: candidate, cliAccount: account, cliSessionId: freshCliSessionId(candidate), cliModel: last.model, cliEffort: last.effort } }
  }
  return { session: created, chat: { ...base, engine: 'whx' as const } }
}
