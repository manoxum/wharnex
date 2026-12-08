import { translate as uiText } from '../../../../../lib/workspace/localization'
import { Icon } from '../../../../presentation/chrome/Icon'

export function GitDiffPlaceholder() {
  return <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-whx-bg p-6">
    <div className="grid max-w-[300px] justify-items-center gap-2.5 text-center">
      <span className="text-whx-faint" aria-hidden="true"><Icon name="file" size={22}/></span>
      <h3 className="!m-0 !text-whx-label !font-medium !text-whx-soft">{uiText('Pré-visualização do diff')}</h3>
      <p className="!m-0 !text-whx-caption !leading-relaxed !text-whx-faint">{uiText('Selecione um ficheiro da lista para rever as alterações.')}</p>
    </div>
  </div>
}
