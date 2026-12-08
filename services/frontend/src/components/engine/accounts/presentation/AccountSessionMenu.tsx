import { translate as uiText } from '../../../../lib/workspace/localization'
import { ControlPopover } from '../../../presentation/workbench'
import { AccountCardActions } from '../AccountCardActions'

type Props = {
  label: string; online: boolean; onLogin: () => void
  onExport?: () => void; onLogout?: () => void; onRemove?: () => void
}
export function AccountSessionMenu({ label, online, onLogin, onExport, onLogout, onRemove }: Props) {
  return <ControlPopover label={uiText('Manage session')} icon="more-horizontal" density="compact" alignment="end">
    {close => <AccountCardActions label={label} online={online} inUse={false} showUse={false} canUse={false} onUse={() => undefined}
      onLogin={() => { close(); onLogin() }}
      onExport={onExport ? () => { close(); onExport() } : undefined}
      onLogout={onLogout ? () => { onLogout(); close() } : undefined}
      onRemove={onRemove ? () => { onRemove(); close() } : undefined}/>}
  </ControlPopover>
}
