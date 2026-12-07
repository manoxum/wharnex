import { translate as uiText } from '../../../../../lib/workspace/localization'
import { desktopBridge } from '../../../../../lib/desktop/bridge/desktop'
import { IconButton } from '../../../../presentation/workbench'
import { useNativeMaximized } from './useNativeMaximized'

export function DesktopWindowControls({ maximizable = true }: { maximizable?: boolean }) {
  const { maximized, toggle } = useNativeMaximized(maximizable)
  const maximizeLabel = maximized === undefined ? 'Maximizar ou restaurar janela' : maximized ? 'Restaurar janela' : 'Maximizar janela'

  return <div role="group" aria-label={uiText('Controlos da janela')} className="flex h-8 shrink-0 items-center gap-0.5 border-l border-whx-border-soft pl-2 [-webkit-app-region:no-drag]">
    <IconButton label={uiText('Minimizar janela')} icon="minus" onClick={() => void desktopBridge()?.windows.minimize()}/>
    {maximizable && <IconButton label={uiText(maximizeLabel)} icon={maximized ? 'window-restore' : 'window-maximize'} onClick={() => void toggle().catch(() => {})}/>}
    <IconButton label={uiText('Fechar janela')} icon="close" className="hover:!bg-whx-danger/15 hover:!text-whx-danger" onClick={() => void desktopBridge()?.windows.close()}/>
  </div>
}
