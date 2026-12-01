import { useState } from 'react'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { ComposerSelectChoice } from '../chat/composer/choices/ComposerSelectChoice'
import { EnginePicker } from './EnginePicker'
import { CLI_EFFORTS, CLI_MODELS, addCliAccount, isCliEngine, loadCliAccounts, loadCliSettings, saveCliSettings, type CliPermissionLevel, type CliUpdateMode, type PlannerEngine } from '../../lib/engine'

export type EngineControlProps = {
  engine?: PlannerEngine; onEngine?: (engine: PlannerEngine, options?: { transfer?: boolean }) => void
  /** The chat already has history, so a switch offers to carry it to the new engine. */
  hasContext?: boolean
  cliPermission?: CliPermissionLevel; onCliPermission?: (level: CliPermissionLevel) => void
  cliAccount?: string; onCliAccount?: (accountId: string) => void
  cliModel?: string; onCliModel?: (model: string) => void
  cliEffort?: string; onCliEffort?: (effort: string) => void
  /** Restart this chat's terminal with an update step (manual updates). */
  onCliUpdate?: () => void
  disabled?: boolean
}
const ADD_ACCOUNT = '__add__'
const OTHER_MODEL = '__other__'

export function EngineControl({ engine = 'whx', onEngine, cliPermission = 'full', onCliPermission, cliAccount = 'default', onCliAccount, cliModel = '', onCliModel, cliEffort = '', onCliEffort, onCliUpdate, hasContext = false, disabled }: EngineControlProps) {
  const [version, setVersion] = useState(0)
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const [confirmUpdate, setConfirmUpdate] = useState(false)
  const [customModel, setCustomModel] = useState<string>()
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
  const chooseModel = (value: string) => { if (value === OTHER_MODEL) { setCustomModel(''); return } onCliModel?.(value) }
  const saveCustomModel = () => {
    const value = (customModel ?? '').trim()
    setCustomModel(undefined)
    if (/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/.test(value)) onCliModel?.(value)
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
      options={[{ value: 'ask', label: uiText('Pedir aprovação') }, { value: 'plan', label: uiText(cli === 'claude' ? 'Planear' : 'Só leitura') }, { value: 'auto', label: uiText('Aprovar por mim') }, { value: 'full', label: uiText('Acesso total') }]}/>}
    {cli && customModel === undefined && <ComposerSelectChoice label={uiText('Modelo da CLI')} title={uiText('Modelo usado pela CLI. Ao mudar, a CLI reinicia e retoma a mesma sessão.')}
      icon={<Icon name="sparkles" size={12}/>} value={cliModel} disabled={disabled} onChange={chooseModel}
      options={[...CLI_MODELS[cli].map((item) => ({ value: item.value, label: uiText(item.label) })), ...(cliModel && !CLI_MODELS[cli].some((item) => item.value === cliModel) ? [{ value: cliModel, label: cliModel }] : []), { value: OTHER_MODEL, label: uiText('Outro modelo…') }]}/>}
    {cli && customModel !== undefined && <form className="inline-flex items-center gap-1" onSubmit={(event) => { event.preventDefault(); saveCustomModel() }}>
      <input autoFocus aria-label={uiText('Identificador do modelo')} placeholder={uiText('ID do modelo')} value={customModel} maxLength={80}
        onChange={(event) => setCustomModel(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setCustomModel(undefined) }}
        className="h-7 w-40 rounded-md border border-whx-border-soft bg-whx-surface px-2 text-whx-label text-whx-soft"/>
      <button type="submit" className="h-7 rounded-md border border-whx-border-soft px-2 text-whx-label text-whx-soft">{uiText('Usar')}</button>
    </form>}
    {cli && <ComposerSelectChoice label={uiText('Esforço da CLI')} title={uiText('Esforço de raciocínio usado pela CLI. Ao mudar, a CLI reinicia e retoma a mesma sessão.')}
      icon={<Icon name="activity" size={12}/>} value={cliEffort} disabled={disabled} onChange={onCliEffort}
      options={CLI_EFFORTS(cli).map((item) => ({ value: item.value, label: uiText(item.label) }))}/>}
    {cli && !adding && <ComposerSelectChoice label={uiText('Conta da CLI')} title={uiText('Cada conta tem a sua própria pasta de credenciais isolada. Aplica-se ao próximo arranque da CLI.')}
      icon={<Icon name="agent" size={12}/>} value={cliAccount} disabled={disabled} onChange={chooseAccount}
      options={[...accounts.map((item) => ({ value: item.id, label: item.label })), { value: ADD_ACCOUNT, label: uiText('+ Adicionar conta…') }]}/>}
    {cli && <ComposerSelectChoice label={uiText('Atualização da CLI')} title={uiText('Manual: atualiza só quando o pedir. Automática: atualiza ao iniciar o terminal, no máximo uma vez por dia. O aviso de atualização da própria CLI nunca bloqueia o terminal.')}
      icon={<Icon name="refresh" size={12}/>} value={updateMode} disabled={disabled} onChange={chooseUpdateMode}
      options={[{ value: 'manual', label: uiText('Manual') }, { value: 'auto', label: uiText('Automática') }]}/>}
    {cli && updateMode === 'manual' && onCliUpdate && <button type="button" disabled={disabled} onClick={requestUpdate} onBlur={() => setConfirmUpdate(false)}
      title={uiText('Atualiza a CLI e retoma a sessão. A CLI em execução é reiniciada.')}
      className={`inline-flex !min-h-7 shrink-0 cursor-pointer items-center gap-1.5 !rounded-full border !px-2.5 !py-0 !font-sans !text-whx-label font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-whx-accent disabled:cursor-not-allowed disabled:opacity-45 ${confirmUpdate ? 'border-whx-accent bg-whx-accent text-[color:var(--theme-bg)]' : '!border-whx-border !bg-whx-muted text-whx-text shadow-sm hover:!border-whx-accent/60 hover:text-whx-text'}`}><Icon name="refresh" size={12}/>{confirmUpdate ? uiText('Confirmar: atualizar e reiniciar') : uiText('Atualizar CLI')}</button>}
    {cli && adding && <form className="inline-flex items-center gap-1" onSubmit={(event) => { event.preventDefault(); saveAccount() }}>
      <input autoFocus aria-label={uiText('Nome da nova conta')} placeholder={uiText('Nome da conta')} value={label} maxLength={80}
        onChange={(event) => { setLabel(event.target.value); setError('') }} onKeyDown={(event) => { if (event.key === 'Escape') { setAdding(false); setLabel(''); setError('') } }}
        className="h-7 w-32 rounded-md border border-whx-border-soft bg-whx-surface px-2 text-whx-label text-whx-soft"/>
      <button type="submit" className="h-7 rounded-md border border-whx-border-soft px-2 text-whx-label text-whx-soft">{uiText('Adicionar')}</button>
      {error && <span role="alert" className="text-whx-caption text-whx-danger">{error}</span>}
    </form>}
  </>
}
