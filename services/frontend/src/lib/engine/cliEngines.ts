import type { CliEngine, CliPermissionLevel } from './contracts'

type Definition = { label: string; binary: string; homeVariable: string; homeDirectory: string; flags: Record<CliPermissionLevel, string>; quiet: string; env: string; update: string }
export const CLI_ENGINES: Record<CliEngine, Definition> = {
  codex: {
    label: 'Codex', binary: 'codex', homeVariable: 'CODEX_HOME', homeDirectory: 'codex',
    // The update prompt would otherwise block the terminal on a menu before the first prompt.
    quiet: '-c check_for_update_on_startup=false', env: '', update: 'npm install -g @openai/codex@latest',
    flags: {
      ask: '--sandbox workspace-write --ask-for-approval on-request',
      auto: '--sandbox workspace-write --ask-for-approval on-request -c approvals_reviewer=auto_review',
      full: '--dangerously-bypass-approvals-and-sandbox',
    },
  },
  claude: {
    label: 'Claude Code', binary: 'claude', homeVariable: 'CLAUDE_CONFIG_DIR', homeDirectory: 'claude',
    quiet: '', env: 'DISABLE_AUTOUPDATER=1 ', update: 'claude update',
    flags: { ask: '--permission-mode default', auto: '--permission-mode acceptEdits', full: '--dangerously-skip-permissions' },
  },
}

const ACCOUNT_ID = /^(?:default|account-[a-f0-9-]{36})$/
const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** `throttled` updates at most once a day (automatic mode); `now` updates before launching (explicit request). */
export type CliUpdateStep = 'none' | 'throttled' | 'now'
export type CliLaunchOptions = { sessionId?: string; resume?: boolean; update?: CliUpdateStep; initialPrompt?: string }
const encodeBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))

/**
 * Shell command typed into the chat's Host PTY to start the CLI with its own isolated account home.
 * `resume` continues the chat's previous CLI session and falls back to a new one when there is none.
 */
export function cliLaunchCommand(engine: CliEngine, permission: CliPermissionLevel = 'full', accountId = 'default', options: CliLaunchOptions = {}): string {
  const cli = CLI_ENGINES[engine]
  const account = ACCOUNT_ID.test(accountId) ? accountId : 'default'
  const sessionId = SESSION_ID.test(options.sessionId ?? '') ? options.sessionId : undefined
  const directory = `$HOME/.wharnex/${cli.homeDirectory}/${account}`
  const home = account === 'default' ? '' : `${cli.homeVariable}="${directory}" `
  const flags = [cli.quiet, cli.flags[permission] ?? cli.flags.full].filter(Boolean).join(' ')
  const run = (args: string) => `${cli.env}${home}${cli.binary} ${args}`
  // A transferred context is the CLI's first prompt, decoded by the shell so no text is ever parsed as code.
  const prompt = options.initialPrompt && !options.resume ? ` "$(printf %s '${encodeBase64(options.initialPrompt)}' | base64 -d)"` : ''
  const fresh = engine === 'claude' && sessionId ? run(`--session-id ${sessionId} ${flags}${prompt}`) : run(`${flags}${prompt}`)
  const resumeCommand = engine === 'codex' ? run(`resume --last ${flags}`) : sessionId ? run(`--resume ${sessionId} ${flags}`) : run(`--continue ${flags}`)
  const body = options.resume ? `${resumeCommand} || ${fresh}` : fresh
  const root = `$HOME/.wharnex/${cli.homeDirectory}`
  const stamp = `${root}/.update-stamp`
  const update = options.update === 'now' ? `${cli.update}; `
    : options.update === 'throttled' ? `[ -n "$(find "${stamp}" -mmin -1440 2>/dev/null)" ] || { ${cli.update} && touch "${stamp}"; }; ` : ''
  const directories = account === 'default' ? `"${root}"` : `"${directory}"`
  return `mkdir -p ${directories} && { ${update}${body}; }`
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
