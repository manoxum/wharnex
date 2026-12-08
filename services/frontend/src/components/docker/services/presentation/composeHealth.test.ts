import { expect, it } from 'vitest'
import type { DockerComposeProject, DockerContainer } from '../../../../types'
import { composeHealth, composeHealthSummary } from './composeHealth'
import { dockerCondition, dockerContainerRunning } from './dockerState'
import { setLocalePreference } from '../../../../lib/workspace/localization'

const stack: DockerComposeProject = { name: 'demo', container_count: 2, running_count: 1, error_count: 0, stopped_count: 1 }
const container = (condition: string, expected_running = false): DockerContainer => ({ id: condition, name: condition, image: 'test', state: condition === 'completed' ? 'exited' : condition, status: '', condition, expected_running, compose_project: 'demo' })

it('keeps a successful migration and active service free of warnings', () => {
  const containers = [container('running', true), container('completed')]
  expect(composeHealth(stack, containers)).toBe('running')
  setLocalePreference('en')
  expect(composeHealthSummary(stack, containers)).toBe('1 active · 1 finished')
  setLocalePreference('pt')
})

it('warns for a required service stopped even with exit code zero', () => {
  const service = { ...container('stopped', true), exit_code: 0 }
  expect(dockerCondition(service)).toBe('missing')
  expect(composeHealth(stack, [container('running'), service])).toBe('warning')
})

it('reports failed jobs, unhealthy services and restart loops', () => {
  expect(composeHealth(stack, [container('error')])).toBe('error')
  expect(composeHealth(stack, [container('restarting')])).toBe('warning')
  expect(dockerContainerRunning({ ...container('error'), state: 'running' })).toBe(true)
})

it('keeps unknown stopped containers and partial aggregate counts neutral', () => {
  expect(composeHealth(stack, [container('running'), container('stopped')])).toBe('stopped')
  expect(composeHealth(stack)).toBe('stopped')
  expect(composeHealth(stack, [{ ...container('error'), compose_project: 'other' }])).toBe('stopped')
})
