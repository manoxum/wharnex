import { translate as uiText } from '../../../../lib/workspace/localization'
import { Icon } from '../../../presentation/chrome/Icon'
import { IconButton } from '../../../presentation/workbench'
import { useInternalWindowHeaderControls } from '../../../workspace/window/chrome'

export function SettingsHeader({ onClose }: { onClose: () => void }) {
  const controls = useInternalWindowHeaderControls()
  return <header className="!flex !h-10 !min-h-10 !shrink-0 !items-center !gap-2 !border-b !border-whx-border-soft !bg-whx-surface !px-3 !py-1">
    <Icon name="settings" size={15}/>
    <h2 className="!m-0 !flex-1 !text-whx-label !font-semibold !text-whx-text">{uiText('Configurações')}</h2>
    {controls || <IconButton label={uiText('Fechar configurações')} icon="close" onClick={onClose}/>}
  </header>
}
