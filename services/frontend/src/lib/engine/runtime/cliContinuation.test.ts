import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'
import { cliLaunchCommand } from './cliEngines'

it.each(['codex', 'claude'] as const)('resumes a transferred %s conversation by UUID without silently starting over', (engine) => {
  const id = '123e4567-e89b-12d3-a456-426614174000'
  const command = cliLaunchCommand(engine, 'ask', 'account-123e4567-e89b-12d3-a456-426614174001', { sessionId: id, resume: true, resumeRequired: true })
  expect(command).toContain(engine === 'codex' ? `resume ${id}` : `--resume ${id}`)
  expect(command).not.toContain(' || ')
  expect(command).not.toContain('--last')
  expect(command).toContain(engine === 'codex' ? 'CODEX_HOME=' : 'CLAUDE_CONFIG_DIR=')
})

it.each(['codex', 'claude'] as const)('refuses a transferred %s conversation without its exact native UUID', (engine) => {
  const command = cliLaunchCommand(engine, 'ask', 'default', { resumeRequired: true, sessionId: 'invalid; id' })
  expect(command).toContain('sessão CLI inválida')
  expect(command).toContain('exit 1')
  expect(command).not.toContain(engine)
})

it('keeps transferred history authoritative even when an old launch flag says fresh', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000'
  const command = cliLaunchCommand('codex', 'ask', 'default', { sessionId: id, resumeRequired: true, resume: false, initialPrompt: 'fresh context' })
  expect(command).toContain(`resume ${id}`)
  expect(command).not.toContain('base64')
})

it('resumes a known Codex UUID even before the metadata pin flag is persisted', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000'
  const command = cliLaunchCommand('codex', 'ask', 'default', { resume: true, sessionId: id })
  expect(command).toContain(`resume ${id}`)
  expect(command).not.toContain('--last')
  expect(command).not.toContain(' || ')
})

it('cannot recover an unidentified Codex chat by resuming another terminal’s latest session', () => {
  const command = cliLaunchCommand('codex', 'ask', 'default', { resume: true })
  expect(command).toContain('sessão CLI inválida')
  expect(command).not.toContain('codex')
  expect(command).not.toContain('--last')
})

it('does not start a second Codex after the exact conversation reports a writer conflict', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000'
  const command = cliLaunchCommand('codex', 'ask', 'default', { resume: true, sessionId: id })
  // Intercept both functions: the real generated shell runs without touching account state.
  const output = execFileSync('bash', ['-c', `mkdir() { :; }; codex() { printf 'CALL:%s\\n' "$*"; return 73; }; ${command}`], { encoding: 'utf8' })
  const calls = output.split('\n').filter((line) => line.startsWith('CALL:'))
  expect(calls).toHaveLength(1)
  expect(calls[0]).toContain(`CALL:resume ${id} `)
  expect(calls[0]).not.toContain('--last')
})

it('leaves the human shell alive when Codex recovery has no native identity', () => {
  const command = cliLaunchCommand('codex', 'ask', 'default', { resume: true })
  const output = execFileSync('bash', ['-c', `${command}; printf 'HOST_SHELL_ALIVE'`], { encoding: 'utf8' })
  expect(output).toContain('sessão CLI inválida')
  expect(output).toContain('HOST_SHELL_ALIVE')
})
