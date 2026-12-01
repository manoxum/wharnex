import type { ChatItem } from '../../types'

const clip = (text: string, limit: number) => text.length > limit ? `${text.slice(0, limit)}…` : text

/**
 * Engine-neutral transcript (adr/ADR-0100). Each engine records its work in its own shape — Wharnex chat items for
 * `whx` and Manual, Claude Code and Codex session files for the CLIs — and every shape is adapted into these entries,
 * so a context transfer reads the same whichever engines are on either side.
 */
export type TranscriptEntry = {
  role: 'user' | 'assistant' | 'tool_call' | 'tool_result'
  text: string
  /** Tool name of a `tool_call`. */
  tool?: string
  /** Paths a `tool_call` names. */
  files?: string[]
  source: 'chat' | 'cli'
}

/** One turn as `GET /api/sessions/{id}/cli-transcript` returns it (already normalised by the backend). */
export type CliTranscriptMessage = { role: TranscriptEntry['role']; text: string; tool?: string; files?: string[] }

/** A subagent the leaving CLI spawned, as the backend summarises it: its task, what it touched and how it ended. */
export type SubagentSummary = { id: string; description?: string; kind?: string; task: string; result: string; files?: string[]; tool_calls: number; finished: boolean }

export const renderSubagent = (agent: SubagentSummary, limits: { task: number; result: number }): string => [
  `Subagente ${agent.description || agent.kind || agent.id}${agent.finished ? '' : ' (não terminou)'} — ${agent.tool_calls} chamada(s) de ferramenta`,
  `  Tarefa: ${clip(agent.task.replace(/\s+/g, ' ').trim(), limits.task)}`,
  ...(agent.files?.length ? [`  Ficheiros: ${agent.files.slice(0, 15).join(', ')}`] : []),
  `  Conclusão: ${clip((agent.result || '(sem conclusão registada)').replace(/\s+/g, ' ').trim(), limits.result)}`,
].join('\n')

export const fromChatItems = (items: ChatItem[]): TranscriptEntry[] => items
  .filter((item) => item.text?.trim() && item.presentation !== 'notice')
  .map((item): TranscriptEntry => ({ role: item.role === 'user' ? 'user' : 'assistant', text: item.text.trim(), source: 'chat' }))

export const fromCliMessages = (messages: CliTranscriptMessage[]): TranscriptEntry[] => messages
  .filter((message) => message.text?.trim())
  .map((message): TranscriptEntry => ({ role: message.role, text: message.text.trim(), tool: message.tool, files: message.files, source: 'cli' }))

/** The CLI session repeats the prompts Wharnex already recorded when they were sent from the composer. */
export function withoutRecordedPrompts(entries: TranscriptEntry[], recorded: TranscriptEntry[]): TranscriptEntry[] {
  const sent = recorded.filter((entry) => entry.role === 'user').map((entry) => entry.text.split('\n')[0]).filter(Boolean)
  return entries.filter((entry) => !(entry.role === 'user' && sent.some((text) => entry.text.startsWith(text))))
}

const COMMAND_TOOL = /bash|shell|exec|command|terminal/i
const oneLine = (text: string, limit: number) => clip(text.replace(/\s+/g, ' ').trim(), limit)

export type ProblemSummary = { objective: string; latestRequest: string; lastState: string; files: string[]; commands: number; lastCommands: string[] }

/** What the next engine needs first: the goal, where the conversation stands, and what was already touched or run. */
export function summarizeProblem(entries: TranscriptEntry[]): ProblemSummary {
  const users = entries.filter((entry) => entry.role === 'user')
  const files: string[] = []
  const commands: string[] = []
  for (const entry of entries) {
    if (entry.role !== 'tool_call') continue
    for (const file of entry.files ?? []) if (!files.includes(file)) files.push(file)
    if (entry.tool && COMMAND_TOOL.test(entry.tool)) commands.push(oneLine(entry.text.slice(entry.tool.length), 160))
  }
  return {
    objective: oneLine(users[0]?.text ?? '', 400),
    latestRequest: users.length > 1 ? oneLine(users[users.length - 1].text, 400) : '',
    lastState: oneLine([...entries].reverse().find((entry) => entry.role === 'assistant')?.text ?? '', 600),
    files: files.slice(-20),
    commands: commands.length,
    lastCommands: commands.slice(-3),
  }
}

/** One entry as the transfer prompt shows it. */
export const renderEntry = (entry: TranscriptEntry, limits: { message: number; tool: number }): string => {
  switch (entry.role) {
    case 'user': return `Utilizador: ${clip(entry.text, limits.message)}`
    case 'assistant': return `Assistente: ${clip(entry.text, limits.message)}`
    case 'tool_call': return `Ferramenta ${clip(entry.text, limits.tool)}`
    default: return `Saída: ${clip(entry.text, limits.tool)}`
  }
}
