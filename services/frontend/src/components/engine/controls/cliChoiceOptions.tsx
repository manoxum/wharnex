import { translate as uiText } from '../../../lib/workspace/localization'
import type { CliEngine, CliPermissionLevel } from '../../../lib/engine'
import { Icon, type IconName } from '../../presentation/chrome/Icon'
import type { CliChoice } from './CliChoiceMenu'

export function cliPermissionChoices(engine: CliEngine): CliChoice<CliPermissionLevel>[] {
  return [
    { value: 'ask', label: uiText('Pedir aprovação'), description: uiText('Rever cada ação antes de executar.'), icon: <Icon name="shield" size={16}/> },
    { value: 'plan', label: uiText(engine === 'claude' ? 'Planear' : 'Só leitura'), description: uiText('Explorar o projeto e preparar os próximos passos.'), icon: <Icon name="knowledge" size={16}/> },
    { value: 'auto', label: uiText('Aprovar por mim'), description: uiText('Aceitar as edições com as proteções da CLI.'), icon: <Icon name="check" size={16}/> },
    { value: 'full', label: uiText('Acesso total'), description: uiText('Sem pedidos de aprovação; acesso direto ao computador.'), icon: <span className="text-whx-warning"><Icon name="alert" size={16}/></span> },
  ]
}

const efforts: Record<string, { icon: IconName; hint: string }> = {
  '': { icon: 'settings', hint: 'Usar a predefinição do modelo.' },
  low: { icon: 'activity', hint: 'Raciocínio breve para tarefas simples.' },
  medium: { icon: 'sparkles', hint: 'Equilíbrio entre detalhe e rapidez.' },
  high: { icon: 'graph', hint: 'Análise mais aprofundada.' },
  xhigh: { icon: 'agent', hint: 'Mais tempo para problemas complexos.' },
  max: { icon: 'agent', hint: 'O maior esforço disponível neste modelo.' },
}

export function cliEffortChoices(choices: ReadonlyArray<{ value: string; label: string }>): CliChoice<string>[] {
  return choices.map((item) => ({ ...item, label: uiText(item.label), description: uiText(efforts[item.value]?.hint || ''),
    icon: <Icon name={efforts[item.value]?.icon || 'activity'} size={16}/> }))
}
