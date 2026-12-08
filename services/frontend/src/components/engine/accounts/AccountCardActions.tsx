import { translate as uiText, formatMessage } from '../../../lib/workspace/localization'
import { useState } from 'react'
import { Icon } from '../../presentation/chrome/Icon'
import { Button } from '../../presentation/workbench/controls'

type Props = {
  showUse?: boolean; label: string; online: boolean; inUse: boolean; canUse: boolean
  onUse: () => void; onLogin: () => void; onExport?: () => void; onEdit?: () => void
  onLogout?: () => void; onRemove?: () => void
}
const action = '!w-full !min-w-0 !min-h-7 !justify-start !px-2.5 !py-1 !text-whx-caption [&>span]:min-w-0 [&>span]:text-left'

/** Session actions preserve explicit confirmation for sign-out and removal. */
export function AccountCardActions({ showUse = true, label, online, inUse, canUse, onUse, onLogin, onLogout, onRemove, onEdit, onExport }: Props) {
  const canUseProfile = canUse && online
  const [confirm, setConfirm] = useState<'logout' | 'remove' | ''>('')
  const ask = (kind: 'logout' | 'remove', run?: () => void) => {
    if (confirm !== kind) { setConfirm(kind); return }
    setConfirm(''); run?.()
  }
  return <div role="group" aria-label={formatMessage("Ações da conta {name}", { name: label })} className="grid min-w-0 gap-2 border-0"
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setConfirm('') }}>
    <div className="grid min-w-0 gap-1">
      {onExport && online && <Button className={action} icon="download" onClick={onExport}>{uiText("Exportar sessão")}</Button>}
      {onEdit && <Button className={action} icon="edit" onClick={onEdit}>{uiText("Editar conta")}</Button>}
      {online && <Button className={action} icon="refresh" onClick={onLogin} title={uiText("Voltar a iniciar sessão com outro utilizador")}>{uiText("Reentrar")}</Button>}
      {inUse ? <span role="status" className="flex min-h-7 min-w-0 items-center gap-2 rounded-md border border-whx-accent/30 bg-whx-accent/10 px-2.5 text-whx-caption font-medium text-whx-accent"><Icon name="check" size={15}/>{uiText("Em uso")}</span>
        : showUse ? <Button className={action} tone="primary" icon="play" disabled={!canUseProfile} onClick={onUse} title={!online ? uiText('Inicie sessão para usar esta conta') : canUse ? uiText('A CLI deste chat passa a usar esta conta no próximo arranque') : uiText('Abra um chat com este engine para escolher a conta')}>{uiText("Usar neste chat")}</Button> : null}
    </div>
    {(online && onLogout || onRemove) && <div className="grid min-w-0 gap-1 border-0 border-t border-solid border-whx-border-soft pt-2">
      {online && onLogout && <Button className={action} icon="reset" tone={confirm === 'logout' ? 'danger' : 'quiet'} onClick={() => ask('logout', onLogout)} title={uiText("Termina a sessão desta conta na CLI; a conta continua na lista")}>{uiText(confirm === 'logout' ? 'Confirmar saída' : 'Sair da conta')}</Button>}
      {onRemove && <Button className={`${action} col-start-2`} icon="trash" tone="danger" onClick={() => ask('remove', onRemove)} title={uiText("Termina a sessão e tira a conta da lista; o histórico da CLI não é apagado")}>{uiText(confirm === 'remove' ? 'Confirmar remoção' : 'Remover')}</Button>}
    </div>}
  </div>
}
