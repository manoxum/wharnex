import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { claudeActivityFlags, CLI_RETURN_ACTIVITY } from './cliActivityFlags'
import { cliLaunchCommand } from './cliEngines'

describe('native CLI lifecycle launch', () => {
  it('merges static Claude lifecycle hooks through one correctly quoted settings argument', () => {
    const settings = JSON.parse(execFileSync('/bin/sh', ['-c', `set -- ${claudeActivityFlags()}; test "$#" = 2 && printf %s "$2"`], { encoding: 'utf8' }))
    expect(Object.keys(settings)).toEqual(['statusLine', 'hooks'])
    for (const [event, state] of [['SessionStart', 'idle'], ['UserPromptSubmit', 'working'], ['Stop', 'idle'], ['StopFailure', 'idle']]) {
      const hook = settings.hooks[event][0].hooks[0]
      expect(hook.type).toBe('command')
      const output = execFileSync('/bin/sh', ['-c', `${hook.command} <<'WHARNEX_HOOK_INPUT'\nignored secret-like hook input\nWHARNEX_HOOK_INPUT\n`], { encoding: 'utf8' })
      expect(JSON.parse(output)).toEqual({ terminalSequence: `\x1b]2;WHARNEX:${state}\x07` })
    }
  })
  it('emits idle when the CLI process returns to the human shell', () => {
    expect(execFileSync('/bin/sh', ['-c', CLI_RETURN_ACTIVITY], { encoding: 'utf8' })).toBe('\x1b]2;WHARNEX:idle\x07')
    for (const engine of ['claude', 'codex'] as const) expect(cliLaunchCommand(engine)).toContain(`; ${CLI_RETURN_ACTIVITY}; }`)
  })
  it('uses native status and session identity without bypassing hook trust', () => {
    const command = cliLaunchCommand('codex')
    expect(command).toContain(`-c 'tui.terminal_title=["status","session-id"]'`)
    expect(command).not.toContain('bypass-hook-trust')
  })
})
