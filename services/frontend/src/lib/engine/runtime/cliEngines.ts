import { cliWorkFlags } from '../work/runtime'
import { claudeActivityFlags, CLI_RETURN_ACTIVITY } from './cliActivityFlags'
import type { CliEngine, CliPermissionLevel } from '../contracts'

type Definition = { label: string; binary: string; homeVariable: string; homeDirectory: string; flags: Record<CliPermissionLevel, string>; quiet: string; env: string; update: string }
export const CLI_ENGINES: Record<CliEngine, Definition> = {
  codex: {
    label: 'Codex', binary: 'codex', homeVariable: 'CODEX_HOME', homeDirectory: 'codex',
    // The update prompt would otherwise block the terminal on a menu before the first prompt.
    quiet: `-c check_for_update_on_startup=false -c 'tui.terminal_title=["status","session-id"]' --no-alt-screen`, env: '', update: 'npm install -g @openai/codex@latest',
    flags: {
      ask: '--sandbox workspace-write --ask-for-approval on-request',
      // Codex has no planning mode; the closest launch posture is read-only.
      plan: '--sandbox read-only --ask-for-approval on-request',
      auto: '--sandbox workspace-write --ask-for-approval on-request -c approvals_reviewer=auto_review',
      full: '--dangerously-bypass-approvals-and-sandbox',
    },
  },
  claude: {
    label: 'Claude Code', binary: 'claude', homeVariable: 'CLAUDE_CONFIG_DIR', homeDirectory: 'claude',
    quiet: '', env: 'DISABLE_AUTOUPDATER=1 ', update: 'claude update',
    flags: { ask: '--permission-mode default', plan: '--permission-mode plan', auto: '--permission-mode acceptEdits', full: '--dangerously-skip-permissions' },
  },
}

const ACCOUNT_ID = /^(?:default|account-[a-f0-9-]{36})$/
const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** `throttled` updates at most once a day (automatic mode) in the background, so it never delays the launch; the new version applies to the next launch; `now` updates before launching (explicit request). */
export type CliUpdateStep = 'none' | 'throttled' | 'now'
export type CliLaunchOptions = { sessionId?: string; resume?: boolean; resumeRequired?: boolean; update?: CliUpdateStep; initialPrompt?: string; model?: string; effort?: string; subagentModel?: string; subagentEffort?: string; trackWork?: boolean }

/** Static model choices; Codex's visible account catalog is merged into the composer when available. */
export const CLI_MODELS: Record<CliEngine, ReadonlyArray<{ value: string; label: string }>> = {
  claude: [
    { value: '', label: 'Predefinido' }, { value: 'opus', label: 'Opus' }, { value: 'sonnet', label: 'Sonnet' }, { value: 'haiku', label: 'Haiku' },
    { value: 'claude-fable-5-2', label: 'Fable 5.2' }, { value: 'claude-opus-5-5', label: 'Opus 5.5' }, { value: 'claude-sonnet-5-5', label: 'Sonnet 5.5' }, { value: 'claude-haiku-5-5', label: 'Haiku 5.5' },
  ],
  codex: [{ value: '', label: 'Predefinido' }],
}
const EFFORT_LABELS = { '': 'Predefinido', none: 'Nenhum', minimal: 'Mínimo', low: 'Baixo', medium: 'Médio', high: 'Alto', xhigh: 'Muito alto', max: 'Máximo' } as const
const EFFORT_LEVELS: Record<CliEngine, ReadonlyArray<keyof typeof EFFORT_LABELS>> = {
  claude: ['', 'low', 'medium', 'high', 'xhigh', 'max'],
  codex: ['', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'],
}
export const CLI_EFFORTS = (engine: CliEngine) => EFFORT_LEVELS[engine].map((value) => ({ value: value as string, label: EFFORT_LABELS[value] as string }))
/** Codex advertises model-specific efforts; unknown models keep the conservative legacy choices. */
export function cliEffortsForModel(engine: CliEngine, supportedEfforts?: readonly string[]) {
  const choices = CLI_EFFORTS(engine)
  if (engine !== 'codex') return choices
  if (supportedEfforts === undefined) return choices.filter(({ value }) => value !== 'none' && value !== 'max')
  const supported = new Set(supportedEfforts)
  return choices.filter(({ value }) => value === '' || supported.has(value))
}
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/

/** Launch flags for the composer's model and effort choices; anything outside the known shapes is dropped, never passed to the shell. */
export function cliModelFlags(engine: CliEngine, model?: string, effort?: string): string {
  const flags: string[] = []
  if (model && MODEL_ID.test(model)) flags.push(engine === 'codex' ? `-m ${model}` : `--model ${model}`)
  if (effort && EFFORT_LEVELS[engine].includes(effort as never)) flags.push(engine === 'codex' ? `-c model_reasoning_effort=${effort}` : `--effort ${effort}`)
  return flags.join(' ')
}
/**
 * Environment that makes Claude Code's subagents run with their own model/effort instead of inheriting the main one.
 * Codex has no equivalent launch setting, so it is left alone. Invalid values are dropped, never passed to the shell.
 */
export function cliSubagentEnv(engine: CliEngine, model?: string, effort?: string): string {
  if (engine !== 'claude') return ''
  const env: string[] = []
  if (model && MODEL_ID.test(model)) env.push(`CLAUDE_CODE_SUBAGENT_MODEL=${model}`)
  if (effort && EFFORT_LEVELS.claude.includes(effort as never)) env.push(`CLAUDE_CODE_SUBAGENT_EFFORT=${effort}`)
  return env.length ? `${env.join(' ')} ` : ''
}
const encodeBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))

/**
 * Shell command typed into the chat's Host PTY to start the CLI with its own isolated account home.
 * Codex resumes only an exact identity; Claude retains its legacy unpinned fallback.
 */
export function cliLaunchCommand(engine: CliEngine, permission: CliPermissionLevel = 'full', accountId = 'default', options: CliLaunchOptions = {}): string {
  const cli = CLI_ENGINES[engine]
  const account = ACCOUNT_ID.test(accountId) ? accountId : 'default'
  const sessionId = SESSION_ID.test(options.sessionId ?? '') ? options.sessionId : undefined
  const resume = options.resume || options.resumeRequired
  if ((options.resumeRequired || (engine === 'codex' && resume)) && !sessionId) return "(printf '%s\n' 'Não foi possível retomar a conversa: sessão CLI inválida.'; exit 1)"
  const directory = `$HOME/.wharnex/${cli.homeDirectory}/${account}`
  const home = account === 'default' ? '' : `${cli.homeVariable}="${directory}" `
  const flags = [cli.quiet, options.trackWork ? cliWorkFlags(engine) : '', engine === 'claude' ? claudeActivityFlags() : '', cli.flags[permission] ?? cli.flags.full, cliModelFlags(engine, options.model, options.effort)].filter(Boolean).join(' ')
  const sqlite = engine === 'codex' && account !== 'default' ? `CODEX_SQLITE_HOME="${directory}" ` : ''
  const stateFlag = sqlite ? `-c "sqlite_home=${directory}" ` : ''
  const subagentEnv = cliSubagentEnv(engine, options.subagentModel, options.subagentEffort)
  const run = (args: string) => `${cli.env}${subagentEnv}${sqlite}${home}${cli.binary} ${stateFlag}${args}`
  // A transferred context is the CLI's first prompt, decoded by the shell so no text is ever parsed as code.
  const prompt = options.initialPrompt && !resume ? ` "$(printf %s '${encodeBase64(options.initialPrompt)}' | base64 -d)"` : ''
  const fresh = engine === 'claude' && sessionId ? run(`--session-id ${sessionId} ${flags}${prompt}`) : run(`${flags}${prompt}`)
  const resumeCommand = engine === 'codex' ? run(`resume ${sessionId} ${flags}`) : sessionId ? run(`--resume ${sessionId} ${flags}`) : run(`--continue ${flags}`)
  const resumeBody = engine === 'codex' || options.resumeRequired ? resumeCommand : `${resumeCommand} || ${fresh}`
  const body = resume ? resumeBody : fresh
  const root = `$HOME/.wharnex/${cli.homeDirectory}`
  const stamp = `${root}/.update-stamp`
  const update = options.update === 'now' ? `${cli.update}; `
    : options.update === 'throttled' ? `[ -n "$(find "${stamp}" -mmin -1440 2>/dev/null)" ] || { touch "${stamp}"; ( ${cli.update} >/dev/null 2>&1 & ); }; ` : ''
  const directories = account === 'default' ? `"${root}"` : `"${directory}"`
  return `mkdir -p ${directories} && { ${update}${body}; ${CLI_RETURN_ACTIVITY}; }`
}

/** Shell command that signs an account in through the CLI's own login flow (opens the provider's page on the host). */
export function cliLoginCommand(engine: CliEngine, accountId = 'default'): string {
  const cli = CLI_ENGINES[engine]
  const account = ACCOUNT_ID.test(accountId) ? accountId : 'default'
  const root = `$HOME/.wharnex/${cli.homeDirectory}`
  const directory = `${root}/${account}`
  const home = account === 'default' ? '' : `${cli.homeVariable}="${directory}" `
  return `mkdir -p "${account === 'default' ? root : directory}" && ${home}${cli.binary} ${engine === 'codex' ? 'login' : 'auth login'}`
}

/**
 * Text forwarded to the CLI stdin, without the final Enter. A multi-line prompt is wrapped in bracketed paste
 * so it stays one message; file references are appended as quoted paths.
 */
export function cliPromptBody(text: string, filePaths: string[] = []): string {
  const paths = filePaths.filter(Boolean).map(quote).join(' ')
  const body = [text.trim(), paths].filter(Boolean).join('\n')
  if (!body) return ''
  return body.includes('\n') ? `\x1b[200~${body}\x1b[201~` : body
}

/** The CLIs read a fast burst of characters as a paste and then treat Enter as a new line, so Enter is its own, later keystroke. */
export const CLI_SUBMIT_DELAY_MS = 350
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Types the prompt into the CLI and submits it. Returns false when there was nothing to send. */
export async function sendCliPrompt(write: (data: string) => Promise<unknown>, text: string, filePaths: string[] = [], wait: (ms: number) => Promise<void> = pause): Promise<boolean> {
  const body = cliPromptBody(text, filePaths)
  if (!body) return false
  await write(body)
  await wait(CLI_SUBMIT_DELAY_MS)
  await write('\r')
  return true
}
