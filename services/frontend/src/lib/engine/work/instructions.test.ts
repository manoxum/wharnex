import { expect, it } from 'vitest'
import { cliLaunchCommand } from '../runtime'
import { cliWorkPrompt } from './instructions'
it.each(['codex', 'claude'] as const)('applies runtime-owned work instructions to the %s CLI without changing account files', (engine) => {
  const command = cliLaunchCommand(engine, 'full', 'default', { trackWork: true })
  expect(command).toContain(engine === 'codex' ? 'developer_instructions=' : '--append-system-prompt')
  expect(command).toContain('TaskCreate/TaskUpdate/TaskList')
  expect(command).toContain('unfinished work')
  expect(command).not.toContain('AGENTS.md >')
})
it('requires clearing only the completed cycle and otherwise preserves unfinished tasks', () => {
  expect(cliWorkPrompt('new request', true)).toContain('clear the old task list before starting this request')
  expect(cliWorkPrompt('followup', false)).toContain('preserve unfinished tasks')
})
