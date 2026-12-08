import { Button } from '../../../presentation/workbench'
import { translate as uiText } from '../../../../lib/workspace/localization'

export function AccountPrimaryActions({ online, inUse, canUse, onLogin, onUse, onEdit }: {
  online: boolean; inUse: boolean; canUse: boolean; onLogin: () => void; onUse: () => void; onEdit?: () => void
}) {
  return <div className="flex shrink-0 flex-wrap items-center gap-2">
    {!online && <Button tone="primary" icon="external" onClick={onLogin}>{uiText('Entrar')}</Button>}
    {onEdit && <Button icon="edit" onClick={onEdit}>{uiText('Editar conta')}</Button>}
    {online && !inUse && canUse && <Button icon="send" onClick={onUse} title={uiText("A CLI deste chat passa a usar esta conta no próximo arranque")}>{uiText('Usar')}</Button>}
  </div>
}
