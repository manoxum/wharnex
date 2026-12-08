import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon, type IconName } from '../../../presentation/chrome/Icon'

export function ConnectionEmpty({ title, description, icon = 'network' }: { title: string; description: string; icon?: IconName }) {
  return <div className="flex min-w-0 items-start gap-3 rounded-md bg-whx-surface px-3 py-3">
    <span className="mt-0.5 shrink-0 text-whx-faint"><Icon name={icon} size={18}/></span>
    <div className="grid min-w-0 gap-1"><strong className="text-whx-label font-medium text-whx-text">{uiText(title)}</strong><p className="!m-0 max-w-[64ch] !text-whx-caption !leading-relaxed !text-whx-faint">{uiText(description)}</p></div>
  </div>
}
