/** Chat engines (adr/ADR-0100): `whx` planner, `manual` transport, and terminal CLIs. */
export type CliEngine = 'codex' | 'claude'
export type PlannerEngine = 'whx' | 'manual' | CliEngine
/** Persisted per chat. Legacy chats stored `chatgpt`; only the CLI engines are meaningful. */
export type StoredEngine = 'chatgpt' | 'whx' | CliEngine
export type CliPermissionLevel = 'ask' | 'plan' | 'auto' | 'full'
/** Why a CLI chat is not working: the operator paused it, or the account's usage allowance ran out (`resetAt` when the CLI said when it returns). */
export type CliHold = { kind: 'paused'; since: number } | { kind: 'limit'; since: number; message: string; resetAt?: number }
export type PlannerChatConfiguration = {
  engine?: StoredEngine
  cliPermission?: CliPermissionLevel
  /** Stable Host PTY id of this chat's CLI terminal. */
  cliTerminalId?: string
  /** Selected account profile id (`default` when unset), per CLI engine. */
  cliAccount?: string
  /** Model chosen in the composer, passed to the CLI at launch (empty = the CLI's own default). */
  /** Set while the CLI is paused or stopped by a usage limit; shown in the composer with its resume actions. */
  cliHold?: CliHold
  /** Resume by itself once the usage allowance is back (persisted per chat). */
  cliAutoResume?: boolean
  cliModel?: string
  /** Reasoning effort chosen in the composer (empty = the CLI's own default). */
  cliEffort?: string
  /** Claude Code session id pinned to this chat (`--session-id`/`--resume`). */
  cliSessionId?: string
  /** True once the CLI ran in this chat, so the next launch resumes instead of starting fresh. */
  cliSessionStarted?: boolean
  /** A transferred native conversation must resume exactly, never fall back to a fresh session. */
  cliResumeRequired?: boolean
  /** Timestamp of the last explicit "update the CLI" request; a change restarts the terminal with an update step. */
  cliUpdateRequest?: number
  /** Timestamp of a request to resume a dead terminal (a send found no live PTY). */
  cliRecoverRequest?: number
  /** Context transferred from the previous engine; delivered once as the CLI's first prompt, then cleared. */
  cliHandoff?: string
}
