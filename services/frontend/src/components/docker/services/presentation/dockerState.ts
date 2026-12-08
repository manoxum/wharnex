import { translate as uiText } from '../../../../lib/workspace/localization'
import type { DockerContainer } from '../../../../types'

export function dockerCondition(container: DockerContainer) {
  const state = (container.condition || container.state || 'stopped').toLowerCase()
  return container.expected_running && ['stopped', 'exited', 'completed', 'created'].includes(state) ? 'missing' : state
}
export function dockerContainerRunning(container: DockerContainer) { return ['running', 'restarting'].includes((container.state || dockerCondition(container)).toLowerCase()) }
export function dockerStateTone(state: string) {
  const value = (state || '').toLowerCase()
  if (value === 'running') return 'running'
  if (value === 'error' || value === 'dead') return 'error'
  if (value === 'restarting' || value === 'missing') return 'warning'
  return 'stopped'
}
export function dockerConditionLabel(state: string) {
  const value = (state || '').toLowerCase()
  if (value === 'running') return uiText('Ativo')
  if (value === 'error' || value === 'dead') return uiText('Falha')
  if (value === 'restarting') return uiText('A reiniciar')
  if (value === 'paused') return uiText('Pausado')
  if (value === 'completed') return uiText('Terminado')
  if (value === 'missing') return uiText('Serviço parado')
  if (value === 'created') return uiText('Criado')
  return uiText('Parado')
}
