import { formatMessage } from '../../workspace/localization'
import type { NativeSubagentQuery, NativeSubagentSnapshot } from '../subagents'
import { desktopBridge } from '../../desktop/bridge/desktop'
import type { CliEngine } from '../contracts'

export type CliUsageLimit = { usedPercent: number; windowMinutes: number | null; resetsAt: number | null }
export type CliModelOption = {
  id: string; label: string; isDefault?: boolean; supportedReasoningEfforts?: string[]; defaultReasoningEffort?: string
}
/** Numbers only: the Desktop never returns message text, paths or credentials (adr/ADR-0100). */
export type CliUsage = {
  engine: CliEngine; accountId: string; loggedIn: boolean
  /** Subscription plan of the account (`plus`, `pro`, `max` + `5x`…), when the CLI's own records show it. */
  plan?: { id: string; tier?: string }
  days: Array<{ date: string; tokens: number; cacheRead?: number }>
  today: number; last7d: number; last30d: number; last5h?: number
  observedAt?: number; limitsObservedAt?: number; limitsSource?: 'live' | 'recorded'
  limits?: { primary: CliUsageLimit | null; secondary: CliUsageLimit | null }
  scannedFiles: number; truncated: boolean
}
export interface CliUsageBridge {
  setDefaultAccount?(engine: CliEngine, accountId: string): Promise<Array<{ id: string; label: string; isDefault?: boolean }>>
  nativeSessions?(request: { engine: CliEngine; accountId: string; projectPath: string }): Promise<Array<{ session_id: string; title: string }>>
  accountProfiles?(engine: CliEngine, seed: Array<{ id: string; label: string }>): Promise<Array<{ id: string; label: string; isDefault?: boolean }>>
  saveAccountLabel?(engine: CliEngine, profile?: { id: string; label: string }, forget?: string): Promise<Array<{ id: string; label: string; isDefault?: boolean }>>
  subagents?(request: NativeSubagentQuery): Promise<NativeSubagentSnapshot>
  exportSession?(request: { engine: CliEngine; accountId: string; password: string; humanConfirmed: true }): Promise<{ cancelled: boolean; filename?: string }>
  importSession?(request: { engine: CliEngine; password: string; humanConfirmed: true }): Promise<{ cancelled: boolean; accountId?: string }>
  sessionMetadata?(request: { chatId?: string; engine: CliEngine; accountId: string; sessionId?: string; sessionHint?: string; sessionName?: string; projectPath: string; discoverActive?: true; recoverOwner?: true }): Promise<{ session_id: string; title: string; terminal_id?: string } | undefined>
  /** Human account switch, including the native paginated Codex history/index. */
  transferCodexSession?(request: { from: string; to: string; sessionId?: string; projectPath: string }): Promise<{ session_id: string }>
  read(engine: CliEngine, accountId: string): Promise<CliUsage>
  /** Account ids that already have a credentials directory on this machine. */
  accounts(engine: CliEngine): Promise<string[]>
  /** Signs the account out through the CLI's own logout command. */
  logout(engine: CliEngine, accountId: string): Promise<{ ok: boolean; reason?: string }>
  /** Visible models reported by the selected Codex profile's own CLI. */
  codexModels?(accountId: string): Promise<CliModelOption[]>
}

export const cliUsageAvailable = () => Boolean(desktopBridge()?.cliUsage)
export function readCliUsage(engine: CliEngine, accountId: string): Promise<CliUsage> {
  const bridge = desktopBridge()?.cliUsage
  if (!bridge) return Promise.reject(new Error('O consumo das contas requer o Wharnex Desktop.'))
  return bridge.read(engine, accountId)
}

export function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)} M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)} k`
  return String(value)
}

export function formatReset(resetsAtSeconds: number | null, nowMs = Date.now()): string {
  if (!resetsAtSeconds) return ''
  const minutes = Math.max(0, Math.round((resetsAtSeconds * 1000 - nowMs) / 60_000))
  if (minutes < 60) return formatMessage('repõe em {count} min', { count: minutes })
  if (minutes < 2_880) return formatMessage('repõe em {count} h', { count: Math.round(minutes / 60) })
  return formatMessage('repõe em {count} d', { count: Math.round(minutes / 1_440) })
}

export async function listCliAccountsOnDisk(engine: CliEngine): Promise<string[]> {
  try { return (await desktopBridge()?.cliUsage?.accounts(engine)) ?? [] } catch { return [] }
}

export async function listCodexModels(accountId: string): Promise<CliModelOption[]> {
  try { return (await desktopBridge()?.cliUsage?.codexModels?.(accountId)) ?? [] } catch { return [] }
}

export function planLabel(plan?: { id: string; tier?: string }): string {
  if (!plan?.id) return ''
  const name = plan.id.replaceAll('_', ' ')
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}${plan.tier ? ` ${plan.tier}` : ''}`
}

const LOGOUT_REASONS: Record<string, string> = { 'cli-missing': 'A CLI não foi encontrada neste computador.', timeout: 'A CLI não respondeu a tempo.', failed: 'A CLI recusou terminar a sessão.' }
export async function logoutCliAccount(engine: CliEngine, accountId: string): Promise<void> {
  const bridge = desktopBridge()?.cliUsage
  if (!bridge) throw new Error('Terminar a sessão requer o Wharnex Desktop.')
  const result = await bridge.logout(engine, accountId)
  if (!result.ok) throw new Error(LOGOUT_REASONS[result.reason ?? ''] ?? 'Não foi possível terminar a sessão.')
}
