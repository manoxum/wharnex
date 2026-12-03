import { claudeQuotaStatusLine } from './claudeQuota'
const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`

/** Static hooks report lifecycle only. They neither read their stdin nor alter account settings. */
export function claudeActivityFlags(): string {
  const hook = (state: 'working' | 'idle') => [{ hooks: [{ type: 'command', command: `printf '%s' ${quote(JSON.stringify({ terminalSequence: `\x1b]2;WHARNEX:${state}\x07` }))}` }] }]
  return `--settings ${quote(JSON.stringify({ statusLine: claudeQuotaStatusLine(), hooks: {
    SessionStart: hook('idle'), UserPromptSubmit: hook('working'), Stop: hook('idle'), StopFailure: hook('idle'),
  } }))}`
}

/** Returning to the human shell ends activity even when the CLI exits abnormally. */
export const CLI_RETURN_ACTIVITY = "printf '\\033]2;WHARNEX:idle\\007'"
