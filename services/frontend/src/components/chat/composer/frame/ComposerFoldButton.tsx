import { translate as uiText } from '../../../../lib/workspace/localization'
import { IconButton } from '../../../presentation/workbench/controls'
import { useComposerDisclosure } from './composerDisclosure'

export function ComposerFoldButton() {
  const disclosure = useComposerDisclosure()
  if (!disclosure) return null
  return <IconButton label={uiText(disclosure.collapsed ? 'Expandir composer' : 'Recolher composer')}
    icon={disclosure.collapsed ? 'arrow-up' : 'arrow-down'} aria-expanded={!disclosure.collapsed}
    aria-controls={disclosure.id} onClick={disclosure.toggle}/>
}
