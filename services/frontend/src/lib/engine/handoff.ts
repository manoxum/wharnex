import type { ChatItem } from '../../types'
import type { PlannerEngine } from './contracts'
import { fromChatItems, fromCliMessages, renderEntry, renderSubagent, summarizeProblem, withoutRecordedPrompts, type CliTranscriptMessage, type SubagentSummary, type TranscriptEntry } from './transcript'

export type { CliTranscriptMessage, SubagentSummary } from './transcript'

const ENGINE_LABEL: Record<PlannerEngine, string> = { whx: 'whx', manual: 'Manual', codex: 'Codex', claude: 'Claude Code' }
const LIMITS = { message: 1_500, tool: 700 }
const TOTAL = 12_000

/** Keeps the most recent rendered entries that fit the budget. */
function recent(entries: TranscriptEntry[] | string[], budget: number, preRendered = false): { kept: string[]; omitted: number } {
  const rendered = preRendered ? entries as string[] : (entries as TranscriptEntry[]).map((entry) => renderEntry(entry, LIMITS))
  const kept: string[] = []
  let size = 0
  for (const text of [...rendered].reverse()) {
    if (size + text.length > budget) break
    kept.unshift(text); size += text.length
  }
  return { kept, omitted: rendered.length - kept.length }
}

const omitted = (count: number) => count > 0 ? [`(${count} entrada(s) mais antiga(s) omitida(s).)`] : []

/**
 * Context handed from one engine to the next when the operator asks for a transfer. Both sources are adapted into
 * the engine-neutral transcript (`transcript.ts`): what Wharnex recorded in the chat and, when the source is a CLI,
 * that CLI's own session (requests, replies and the commands it ran with their output). The prompt opens with a
 * summary of the problem so the receiving engine starts oriented, then lists the recent turns of each source.
 * `limit` bounds the chat part and `transcriptLimit` the CLI session.
 */
export function buildHandoff({ from, to, items, project, transcript = [], subagents = [], limit = TOTAL, transcriptLimit = TOTAL }: { from: PlannerEngine; to: PlannerEngine; items: ChatItem[]; project?: string; transcript?: CliTranscriptMessage[]; subagents?: SubagentSummary[]; limit?: number; transcriptLimit?: number }): string {
  const chat = fromChatItems(items)
  const session = withoutRecordedPrompts(fromCliMessages(transcript), chat)
  const summary = summarizeProblem([...chat, ...session])
  const recentChat = recent(chat, limit)
  const recentSession = recent(session, transcriptLimit)
  const agentFiles = subagents.flatMap((agent) => agent.files ?? [])
  const allFiles = [...new Set([...summary.files, ...agentFiles])].slice(-25)
  const delegated = recent(subagents.map((agent) => renderSubagent(agent, { task: 500, result: 1_200 })), Math.max(2_000, Math.floor(transcriptLimit / 3)), true)
  const facts = [
    summary.objective && `- Objetivo inicial: ${summary.objective}`,
    summary.latestRequest && `- Pedido mais recente: ${summary.latestRequest}`,
    summary.lastState && `- Último estado (última resposta do assistente): ${summary.lastState}`,
    allFiles.length > 0 && `- Ficheiros lidos ou alterados: ${allFiles.join(', ')}`,
    summary.commands > 0 && `- Comandos executados: ${summary.commands} (mais recentes: ${summary.lastCommands.join(' | ')})`,
  ].filter(Boolean) as string[]
  return [
    `Contexto transferido do engine ${ENGINE_LABEL[from]} para ${ENGINE_LABEL[to]}${project ? ` (projeto ${project})` : ''}.`,
    'Retome o trabalho a partir da conversa abaixo. Não execute nada nem altere ficheiros até receber a próxima instrução.',
    ...(facts.length ? ['', '## Resumo do problema', ...facts] : []),
    '',
    '## Conversa registada no chat',
    ...omitted(recentChat.omitted),
    recentChat.kept.length ? recentChat.kept.join('\n\n') : '(Ainda não há conversa registada.)',
    ...(delegated.kept.length ? ['', `## Subagentes do ${ENGINE_LABEL[from]} (trabalho delegado: tarefa, ficheiros e conclusão)`, ...omitted(delegated.omitted), delegated.kept.join('\n\n')] : []),
    ...(recentSession.kept.length ? ['', `## Sessão do ${ENGINE_LABEL[from]} (pedidos, respostas e comandos executados, com a respetiva saída)`, ...omitted(recentSession.omitted), recentSession.kept.join('\n\n')] : []),
  ].join('\n')
}
