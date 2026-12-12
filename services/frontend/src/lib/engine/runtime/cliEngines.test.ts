import { claudeActivityFlags } from './cliActivityFlags'
import { describe, expect, it, vi } from 'vitest'
import { CLI_SUBMIT_DELAY_MS, cliEffortsForModel, cliModelFlags, cliSubagentEnv, cliLaunchCommand, cliLoginCommand, cliPromptBody, sendCliPrompt } from './cliEngines'
import { addCliAccount, adoptCliAccounts, loadCliAccounts } from '../cliAccounts'
import { resolveEngine } from '../resolve'
import { loadCliSettings, saveCliSettings } from '../cliSettings'

const memory = () => { const data = new Map<string, string>(); return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) } }
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'

describe('CLI launch', () => {
  it('maps each Codex permission level to CLI options', () => {
    expect(cliLaunchCommand('codex', 'full')).toBe(`mkdir -p "$HOME/.wharnex/codex" && { codex -c check_for_update_on_startup=false -c 'tui.terminal_title=["status","session-id"]' --no-alt-screen --dangerously-bypass-approvals-and-sandbox; printf '\\033]2;WHARNEX:idle\\007'; }`)
    expect(cliLaunchCommand('codex', 'ask')).toContain('--ask-for-approval on-request')
    expect(cliLaunchCommand('codex', 'auto')).toContain('approvals_reviewer=auto_review')
  })
  it('maps each Claude Code permission level to CLI options', () => {
    expect(cliLaunchCommand('claude', 'full')).toContain(`{ DISABLE_AUTOUPDATER=1 claude ${claudeActivityFlags()} --dangerously-skip-permissions;`)
    expect(cliLaunchCommand('claude', 'ask')).toContain(`DISABLE_AUTOUPDATER=1 claude ${claudeActivityFlags()} --permission-mode default;`)
    expect(cliLaunchCommand('claude', 'auto')).toContain(`DISABLE_AUTOUPDATER=1 claude ${claudeActivityFlags()} --permission-mode acceptEdits;`)
  })
  it('isolates a named account with the CLI-specific home variable', () => {
    expect(cliLaunchCommand('codex', 'ask', ID)).toContain(`CODEX_HOME="$HOME/.wharnex/codex/${ID}" codex`)
    expect(cliLaunchCommand('claude', 'ask', ID)).toContain(`DISABLE_AUTOUPDATER=1 CLAUDE_CONFIG_DIR="$HOME/.wharnex/claude/${ID}" claude`)
  })
  it('never lets the CLI update prompt block the terminal', () => {
    expect(cliLaunchCommand('codex', 'ask')).toContain('check_for_update_on_startup=false')
    expect(cliLaunchCommand('claude', 'ask')).toContain('DISABLE_AUTOUPDATER=1')
  })
  it('stops Codex recovery visibly when its native session identity is unavailable', () => {
    const command = cliLaunchCommand('codex', 'full', 'default', { resume: true })
    expect(command).toContain('sessão CLI inválida')
    expect(command).toContain('exit 1')
    expect(command).not.toContain('codex resume')
    expect(command).not.toContain('--last')
    expect(command).not.toContain(' || ')
  })
  it('only updates when asked: not at all by default, daily when automatic, immediately on request', () => {
    expect(cliLaunchCommand('codex', 'ask')).not.toContain('npm install')
    const throttled = cliLaunchCommand('codex', 'ask', 'default', { update: 'throttled' })
    expect(throttled).toContain('-mmin -1440')
    expect(throttled).toContain('( npm install -g @openai/codex@latest >/dev/null 2>&1 & )')
    expect(throttled.indexOf('touch')).toBeLessThan(throttled.indexOf('npm install'))
    expect(cliLaunchCommand('claude', 'ask', 'default', { update: 'now' })).toContain('{ claude update; DISABLE_AUTOUPDATER=1 claude')
  })
  it('pins each chat to its own Claude Code session id and resumes it', () => {
    const sessionId = '123e4567-e89b-12d3-a456-426614174000'
    expect(cliLaunchCommand('claude', 'ask', 'default', { sessionId })).toContain(`--session-id ${sessionId}`)
    const resumed = cliLaunchCommand('claude', 'ask', 'default', { sessionId, resume: true })
    expect(resumed).toContain(`--resume ${sessionId}`)
    expect(resumed).toContain(`|| DISABLE_AUTOUPDATER=1 claude --session-id ${sessionId}`)
    expect(cliLaunchCommand('claude', 'ask', 'default', { sessionId: 'not; a uuid' })).not.toContain('--session-id')
  })
  it.each(['codex', 'claude'] as const)('never uses a forged %s account ID or directory', (engine) => {
    expect(cliLaunchCommand(engine, 'ask', 'x; rm -rf /')).toBe(cliLaunchCommand(engine, 'ask', 'default'))
  })
})

describe('CLI prompt input', () => {
  it('types a single line without the Enter', () => expect(cliPromptBody('olá')).toBe('olá'))
  it('wraps multi-line prompts in bracketed paste and quotes file paths', () => {
    expect(cliPromptBody('a\nb', ["/tmp/it's.png"])).toBe(`\x1b[200~a\nb\n'/tmp/it'\\''s.png'\x1b[201~`)
  })
  it('sends nothing for an empty prompt', async () => {
    const write = vi.fn()
    expect(cliPromptBody('  ')).toBe('')
    expect(await sendCliPrompt(write, '  ')).toBe(false)
    expect(write).not.toHaveBeenCalled()
  })
  it('submits with Enter as a separate, later keystroke so the CLI does not read it as pasted text', async () => {
    const order: string[] = []
    const write = vi.fn(async (data: string) => { order.push(`write:${JSON.stringify(data)}`) })
    const wait = vi.fn(async (ms: number) => { order.push(`wait:${ms}`) })
    expect(await sendCliPrompt(write, 'corrige o login', [], wait)).toBe(true)
    expect(order).toEqual(['write:"corrige o login"', `wait:${CLI_SUBMIT_DELAY_MS}`, 'write:"\\r"'])
  })
  it('submits a multi-line prompt the same way', async () => {
    const written: string[] = []
    await sendCliPrompt(async (data) => { written.push(data) }, 'a\nb', [], async () => undefined)
    expect(written).toEqual(['\x1b[200~a\nb\x1b[201~', '\r'])
  })
})

describe('engine resolution and accounts', () => {
  it('derives whx/manual from the transport mode and CLIs from the chat', () => {
    expect(resolveEngine({ engine: 'chatgpt' }, 'scraper')).toBe('whx')
    expect(resolveEngine({ engine: 'chatgpt' }, 'manual')).toBe('manual')
    expect(resolveEngine({ engine: 'codex' }, 'manual')).toBe('codex')
    expect(resolveEngine({ engine: 'claude' }, 'scraper')).toBe('claude')
  })
  it('keeps accounts separate per CLI and persists labels only', () => {
    const storage = memory()
    expect(addCliAccount('claude', 'Trabalho', storage)).toHaveLength(2)
    expect(loadCliAccounts('claude', storage)[1].label).toBe('Trabalho')
    expect(loadCliAccounts('codex', storage).map((item) => item.id)).toEqual(['default'])
    expect(() => addCliAccount('claude', '', storage)).toThrow()
  })
})

describe('CLI settings', () => {
  it('defaults to manual updates and keeps each engine separate', () => {
    const data = new Map<string, string>()
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
    expect(loadCliSettings('codex', storage).updateMode).toBe('manual')
    saveCliSettings('codex', { updateMode: 'auto' }, storage)
    expect(loadCliSettings('codex', storage).updateMode).toBe('auto')
    expect(loadCliSettings('claude', storage).updateMode).toBe('manual')
  })
})

describe('account login and discovery', () => {
  it('signs each CLI in through its own login flow inside the account home', () => {
    expect(cliLoginCommand('codex')).toBe('mkdir -p "$HOME/.wharnex/codex" && codex login')
    expect(cliLoginCommand('claude', ID)).toBe(`mkdir -p "$HOME/.wharnex/claude/${ID}" && CLAUDE_CONFIG_DIR="$HOME/.wharnex/claude/${ID}" claude auth login`)
    expect(cliLoginCommand('codex', 'x; rm -rf /')).not.toContain('CODEX_HOME')
  })
  it('adopts accounts that exist on disk without a label, once', () => {
    const storage = memory()
    expect(adoptCliAccounts('codex', [ID, 'bad id'], storage).map((item) => item.label)).toEqual(['Predefinida', 'Conta 123e4567'])
    expect(adoptCliAccounts('codex', [ID], storage)).toHaveLength(2)
  })
})

describe('cli model, effort and mode flags', () => {
  it('passes the chosen model and effort at launch for each CLI', () => {
    expect(cliLaunchCommand('claude', 'plan', 'default', { model: 'claude-sonnet-5-5', effort: 'high' })).toContain('--permission-mode plan --model claude-sonnet-5-5 --effort high')
    expect(cliLaunchCommand('codex', 'plan', 'default', { model: 'gpt-x', effort: 'xhigh' })).toContain('--sandbox read-only --ask-for-approval on-request -m gpt-x -c model_reasoning_effort=xhigh')
    expect(cliLaunchCommand('codex', 'plan', 'default', { model: 'gpt-5.6-luna', effort: 'max' })).toContain('-m gpt-5.6-luna -c model_reasoning_effort=max')
  })
  it('offers Codex max effort only when the selected model advertises it', () => {
    expect(cliEffortsForModel('codex').map((item) => item.value)).not.toContain('max')
    expect(cliEffortsForModel('codex', ['low', 'max']).map((item) => item.value)).toEqual(['', 'low', 'max'])
  })
  it('adds nothing for the default choice and never lets a value reach the shell', () => {
    expect(cliModelFlags('claude', '', '')).toBe('')
    expect(cliModelFlags('claude', 'x; rm -rf ~', 'max; id')).toBe('')
    expect(cliModelFlags('codex', '$(id)', 'max; id')).toBe('')
    expect(cliModelFlags('claude', 'opus', 'minimal')).toBe('--model opus')
  })
})

describe('subagent model and effort', () => {
  it('sets Claude Code subagent environment variables at launch and ignores invalid values', () => {
    expect(cliLaunchCommand('claude', 'full', 'default', { subagentModel: 'claude-sonnet-5-5', subagentEffort: 'high' }))
      .toContain('CLAUDE_CODE_SUBAGENT_MODEL=claude-sonnet-5-5 CLAUDE_CODE_SUBAGENT_EFFORT=high claude')
    expect(cliSubagentEnv('claude', 'x; rm -rf /', 'bogus')).toBe('')
    expect(cliLaunchCommand('claude', 'full', 'default', {})).not.toContain('CLAUDE_CODE_SUBAGENT')
  })
  it('leaves Codex untouched because it has no equivalent launch setting', () => {
    expect(cliSubagentEnv('codex', 'gpt-x', 'high')).toBe('')
  })
})
