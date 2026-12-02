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
