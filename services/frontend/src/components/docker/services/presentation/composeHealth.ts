import type { DockerComposeProject, DockerContainer } from '../../../../types'
import { formatMessage, translate as uiText } from '../../../../lib/workspace/localization'
import { dockerCondition, dockerStateTone } from './dockerState'

type Tone = 'running' | 'warning' | 'error' | 'stopped'
function members(project: DockerComposeProject, containers: DockerContainer[]) {
  return containers.filter(container => container.compose_project === project.name)
}

export function composeHealth(project: DockerComposeProject, containers: DockerContainer[] = []): Tone {
  const states = members(project, containers).map(dockerCondition)
  if (project.error_count > 0 || states.includes('error')) return 'error'
  if (states.some(state => dockerStateTone(state) === 'warning')) return 'warning'
  // Aggregate counts alone cannot establish whether an inactive process is a failed service.
  if (states.length) {
    if (states.some(state => ['stopped', 'exited', 'paused', 'created'].includes(state))) return 'stopped'
    return states.includes('running') ? 'running' : 'stopped'
  }
  return project.running_count === project.container_count && project.running_count > 0 ? 'running' : 'stopped'
}

export function composeHealthSummary(project: DockerComposeProject, containers: DockerContainer[] = []) {
  const states = members(project, containers).map(dockerCondition)
  if (!states.length) return formatMessage(project.running_count === 1 ? '{count} ativo' : '{count} ativos', { count: project.running_count })
  const counts = new Map<string, number>()
  for (const state of states) counts.set(state, (counts.get(state) || 0) + 1)
  const labels = [
    ['running', '{count} ativo', '{count} ativos'],
    ['completed', '{count} terminado', '{count} terminados'],
    ['error', '{count} falha', '{count} falhas'],
    ['missing', '{count} serviço parado', '{count} serviços parados'],
    ['restarting', '{count} a reiniciar', '{count} a reiniciar'],
  ]
  const parts = labels.flatMap(([state, singular, plural]) => {
    const count = counts.get(state) || 0
    return count ? [formatMessage(count === 1 ? singular : plural, { count })] : []
  })
  const inactive = states.filter(state => ['stopped', 'exited', 'paused', 'created'].includes(state)).length
  if (inactive) parts.push(formatMessage(inactive === 1 ? '{count} inativo' : '{count} inativos', { count: inactive }))
  return parts.join(' · ') || uiText('Sem containers')
}
