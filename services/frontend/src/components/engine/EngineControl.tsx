import { useState } from 'react'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { ComposerSelectChoice } from '../chat/composer/choices/ComposerSelectChoice'
import { EnginePicker } from './EnginePicker'
import { addCliAccount, isCliEngine, loadCliAccounts, loadCliSettings, saveCliSettings, type CliPermissionLevel, type CliUpdateMode, type PlannerEngine } from '../../lib/engine'

export type EngineControlProps = {
  engine?: PlannerEngine; onEngine?: (engine: PlannerEngine, options?: { transfer?: boolean }) => void
  /** The chat already has history, so a switch offers to carry it to the new engine. */
  hasContext?: boolean
  cliPermission?: CliPermissionLevel; onCliPermission?: (level: CliPermissionLevel) => void
  cliAccount?: string; onCliAccount?: (accountId: string) => void
  /** Restart this chat's terminal with an update step (manual updates). */
  onCliUpdate?: () => void
  disabled?: boolean
}
const ADD_ACCOUNT = '__add__'

export function EngineControl({ engine = 'whx', onEngine, cliPermission = 'full', onCliPermission, cliAccount = 'default', onCliAccount, onCliUpdate, hasContext = false, disabled }: EngineControlProps) {
  const [version, setVersion] = useState(0)
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const [confirmUpdate, setConfirmUpdate] = useState(false)
  const cli = isCliEngine(engine) ? engine : undefined
  const accounts = cli ? loadCliAccounts(cli) : []
  void version
  const updateMode = cli ? loadCliSettings(cli).updateMode : 'manual'
  const chooseUpdateMode = (mode: CliUpdateMode) => { if (!cli) return; saveCliSettings(cli, { updateMode: mode }); setConfirmUpdate(false); setVersion((current) => current + 1) }
  const requestUpdate = () => { if (!confirmUpdate) { setConfirmUpdate(true); return } setConfirmUpdate(false); onCliUpdate?.() }
  const chooseAccount = (value: string) => {
    if (value === ADD_ACCOUNT) { setAdding(true); return }
    onCliAccount?.(value)
  }
  const saveAccount = () => {
    if (!cli) return
    try {
      const next = addCliAccount(cli, label)
      setVersion((current) => current + 1); setAdding(false); setLabel(''); setError('')
      onCliAccount?.(next[next.length - 1].id)
    } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)) }
  }
  return <>
    <EnginePicker value={engine} onChange={onEngine} hasContext={hasContext} disabled={disabled}/>
    {cli && <ComposerSelectChoice label={uiText('Permissões da CLI')} title={uiText('Pedir aprovação · Aprovar por mim (aceitar edições) · Acesso total (sem pedidos, acesso direto ao computador). Aplica-se ao próximo arranque da CLI.')}
      icon={<Icon name="shield" size={12}/>} value={cliPermission} disabled={disabled} onChange={onCliPermission}
      options={[{ value: 'ask', label: uiText('Pedir aprovação') }, { value: 'auto', label: uiText('Aprovar por mim') }, { value: 'full', label: uiText('Acesso total') }]}/>}
    {cli && !adding && <ComposerSelectChoice label={uiText('Conta da CLI')} title={uiText('Cada conta tem a sua própria pasta de credenciais isolada. Aplica-se ao próximo arranque da CLI.')}
      icon={<Icon name="agent" size={12}/>} value={cliAccount} disabled={disabled} onChange={chooseAccount}
      options={[...accounts.map((item) => ({ value: item.id, label: item.label })), { value: ADD_ACCOUNT, label: uiText('+ Adicionar conta…') }]}/>}
    {cli && <ComposerSelectChoice label={uiText('Atualização da CLI')} title={uiText('Manual: atualiza só quando o pedir. Automática: atualiza ao iniciar o terminal, no máximo uma vez por dia. O aviso de atualização da própria CLI nunca bloqueia o terminal.')}
      icon={<Icon name="refresh" size={12}/>} value={updateMode} disabled={disabled} onChange={chooseUpdateMode}
      options={[{ value: 'manual', label: uiText('Atualização manual') }, { value: 'auto', label: uiText('Atualização automática') }]}/>}
    {cli && updateMode === 'manual' && onCliUpdate && <button type="button" disabled={disabled} onClick={requestUpdate} onBlur={() => setConfirmUpdate(false)}
      title={uiText('Atualiza a CLI e retoma a sessão. A CLI em execução é reiniciada.')}
      className="h-8 shrink-0 cursor-pointer rounded-md border border-whx-border-soft px-2 text-whx-label text-whx-soft">{confirmUpdate ? uiText('Confirmar: atualizar e reiniciar') : uiText('Atualizar CLI')}</button>}
    {cli && adding && <form className="inline-flex items-center gap-1" onSubmit={(event) => { event.preventDefault(); saveAccount() }}>
      <input autoFocus aria-label={uiText('Nome da nova conta')} placeholder={uiText('Nome da conta')} value={label} maxLength={80}
        onChange={(event) => { setLabel(event.target.value); setError('') }} onKeyDown={(event) => { if (event.key === 'Escape') { setAdding(false); setLabel(''); setError('') } }}
        className="h-7 w-32 rounded-md border border-whx-border-soft bg-whx-surface px-2 text-whx-label text-whx-soft"/>
      <button type="submit" className="h-7 rounded-md border border-whx-border-soft px-2 text-whx-label text-whx-soft">{uiText('Adicionar')}</button>
      {error && <span role="alert" className="text-whx-caption text-whx-danger">{error}</span>}
    </form>}
  </>
}
