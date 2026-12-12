import { loadCliDefaultAccount, refreshCliAccountProfiles } from '../../../lib/engine/profiles'
import { buildHandoff, isCliEngine, loadLastCliSettings, type CliTranscriptMessage, type PlannerEngine, type SubagentSummary } from '../../../lib/engine'
import { encodeChatAttachments, type WorkspaceChat } from '../../../lib/chat'
import { api } from '../../../lib/transport'
import type { ChatItem, Session } from '../../../types'

/** Codex owns its UUID; Claude accepts a caller-supplied UUID at launch. */
export const freshCliSessionId = (engine: 'codex' | 'claude') => engine === 'claude' ? crypto.randomUUID() : undefined

export async function prepareEngineSwitch({ chat, session, from, to, items, transfer }: {
  chat: WorkspaceChat; session: Session; from: PlannerEngine; to: PlannerEngine; items: ChatItem[]; transfer?: boolean
}, transport: Pick<typeof api, 'cliTranscript' | 'closeTerminal' | 'cliAttachment'> = api) {
  let transcript: CliTranscriptMessage[] = []
  let subagents: SubagentSummary[] = []
  if (transfer && isCliEngine(from)) {
    try {
      const recorded = await transport.cliTranscript(session.id, { engine: from, account: chat.cliAccount, sessionId: chat.cliSessionId })
      transcript = recorded.messages; subagents = recorded.subagents ?? []
    } catch { /* The transfer still carries the chat record. */ }
  }
  if (chat.cliTerminalId) void transport.closeTerminal(session.id, chat.cliTerminalId).catch(() => undefined)
  const base = { from, to, items, project: session.project_path.split('/').filter(Boolean).pop(), transcript, subagents }
  let handoff = transfer ? buildHandoff(isCliEngine(to) ? { ...base, limit: 40_000, transcriptLimit: 120_000 } : { ...base, limit: 12_000, transcriptLimit: 16_000 }) : ''
  if (handoff.length > 3_000 && isCliEngine(to)) {
    try {
      const [file] = await encodeChatAttachments([new File([handoff], 'context-handoff.md', { type: 'text/markdown' })])
      const stored = await transport.cliAttachment(session.id, chat.id, file)
      handoff = `O contexto da conversa anterior (engine ${from}) está em ${stored.path}. Leia esse ficheiro por completo, retome o trabalho a partir dele e não execute nada nem altere ficheiros até receber a próxima instrução.`
    } catch { handoff = handoff.slice(-3_000) }
  }
  if (isCliEngine(to)) await refreshCliAccountProfiles(to)
  const patch: Partial<WorkspaceChat> = isCliEngine(to)
    ? { engine: to, cliAccount: loadCliDefaultAccount(to), cliModel: loadLastCliSettings(to).model, cliEffort: loadLastCliSettings(to).effort, cliTerminalId: '', cliSessionStarted: false, cliResumeRequired: false, cliSessionId: freshCliSessionId(to), cliHandoff: handoff }
    : { engine: 'whx', cliTerminalId: '', cliHandoff: '' }
  return { patch, handoff }
}
