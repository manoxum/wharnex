import { translate } from '../../../lib/workspace/localization'

export function applyReferenceActionLabels(chip: HTMLElement) {
  for (const action of chip.querySelectorAll<HTMLButtonElement>('[data-directive-chip-action]')) {
    const label = translate(action.dataset.directiveChipAction === 'configure' ? 'Configurar referência' : 'Remover')
    action.setAttribute('aria-label', label)
    action.title = label
  }
}
