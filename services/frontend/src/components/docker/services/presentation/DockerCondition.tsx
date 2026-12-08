import { Icon, type IconName } from '../../../presentation/chrome/Icon'
import { translate as uiText } from '../../../../lib/workspace/localization'
import { dockerConditionLabel, dockerStateTone } from './dockerState'

const tones = { running: 'text-whx-running', warning: 'text-whx-warning', error: 'text-whx-danger', stopped: 'text-whx-faint' }
export function DockerStateDot({ tone }: { tone: keyof typeof tones }) {
  return <span className={`inline-block size-1.5 shrink-0 rounded-full bg-current ${tones[tone]}`} aria-hidden="true"/>
}
export function DockerCondition({ state }: { state: string }) {
  const icons: Record<string, IconName> = { running: 'play', completed: 'check', stopped: 'pause', missing: 'alert', error: 'alert', restarting: 'refresh', paused: 'pause', created: 'clock' }
  return <span className={`inline-flex shrink-0 items-center gap-1 text-whx-caption ${tones[dockerStateTone(state)]}`} title={uiText(dockerConditionLabel(state))}><Icon name={icons[state] || 'pause'} size={11}/>{uiText(dockerConditionLabel(state))}</span>
}
