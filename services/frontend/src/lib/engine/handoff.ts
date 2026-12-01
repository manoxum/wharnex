import type { ChatItem } from '../../types'
import type { PlannerEngine } from './contracts'

const ENGINE_LABEL: Record<PlannerEngine, string> = { whx: 'whx', manual: 'Manual', codex: 'Codex', claude: 'Claude Code' }
const PER_MESSAGE = 1_500
const TOTAL = 12_000

const clip = (text: string, limit: number) => text.length > limit ? `${text.slice(0, limit)}… [cortado]` : text

/**
 * Context handed from one engine to the next when the operator asks for a transfer. It carries only what Wharnex
 * itself recorded in the chat (user requests and harness replies). A CLI's own replies are ephemeral terminal
 * output Wharnex never reads, so they are not part of it.
 */
export function buildHandoff({ from, to, items, project }: { from: PlannerEngine; to: PlannerEngine; items: ChatItem[]; project?: string }): string {
  const entries = items
    .filter((item) => item.text?.trim() && item.presentation !== 'notice')
    .map((item) => `${item.role === 'user' ? 'Utilizador' : 'Assistente'}: ${clip(item.text.trim(), PER_MESSAGE)}`)
  const kept: string[] = []
  let size = 0
  for (const entry of [...entries].reverse()) {
    if (size + entry.length > TOTAL) break
    kept.unshift(entry); size += entry.length
  }
  const omitted = entries.length - kept.length
  return [
    `Contexto transferido do engine ${ENGINE_LABEL[from]} para ${ENGINE_LABEL[to]}${project ? ` (projeto ${project})` : ''}.`,
    'Retome o trabalho a partir da conversa abaixo. Não execute nada nem altere ficheiros até receber a próxima instrução.',
    omitted > 0 ? `(${omitted} mensagem(ns) mais antiga(s) omitida(s).)` : '',
    '',
    kept.length ? kept.join('\n\n') : '(Ainda não há conversa registada.)',
  ].filter((line, index) => line !== '' || index === 3).join('\n')
}
