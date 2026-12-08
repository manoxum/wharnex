import type { NativeWork } from '../work/types'
import { desktopBridge } from '../../desktop/bridge/desktop'
import type { CliEngine } from '../contracts'
export type NativeAgentState = 'working' | 'completed' | 'stopped' | 'failed' | 'unknown'
export type NativeSubagent = { id: string; parentId: string; name: string; kind: string; depth: number; state: NativeAgentState; updatedAt: string; truncated: boolean; model?: string; effort?: string }
export type NativeAgentMessage = { role: 'user' | 'assistant' | 'tool_call' | 'tool_result'; text: string; tool?: string; at?: string }
export type NativeSubagentQuery = { engine: CliEngine; accountId: string; sessionId: string; agentId?: string; workOnly?: boolean; taskRegistry?: { chatId: string; cycleId: string; fileName: string; projectPath: string } }
export type NativeSubagentSnapshot = { agents: NativeSubagent[]; observedAt: number; truncated: boolean; work?: NativeWork; transcript?: { agentId: string; messages: NativeAgentMessage[]; truncated: boolean } }
export const subagentMonitorAvailable = () => Boolean(desktopBridge()?.cliUsage?.subagents)
export async function readNativeSubagents(query: NativeSubagentQuery): Promise<NativeSubagentSnapshot> {
  const read = desktopBridge()?.cliUsage?.subagents
  if (!read) throw new Error('O acompanhamento de subagentes requer o Wharnex Desktop atualizado.')
  return read(query)
}
