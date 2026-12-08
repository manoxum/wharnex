import { useCliAccountProfiles, saveCliAccountName } from '../../lib/engine/profiles'
import { useCallback, useEffect, useRef, useState } from 'react'
import { translate as uiText } from '../../lib/workspace/localization'
import { Icon } from '../presentation/chrome/Icon'
import { CliChoiceMenu, cliPermissionChoices, cliEffortChoices } from './controls'
import { EnginePicker } from './EnginePicker'
import { ControlPopover } from '../presentation/workbench'
import { cliEffortsForModel, CLI_EFFORTS, CLI_MODELS, isCliEngine, listCodexModels, loadCliSettings, saveCliSettings, type CliComposerSettings, type CliModelOption, type CliPermissionLevel, type CliUpdateMode, type PlannerEngine } from '../../lib/engine'

export type EngineControlProps = {
  engine?: PlannerEngine; onEngine?: (engine: PlannerEngine, options?: { transfer?: boolean }) => void
  /** The chat already has history, so a switch offers to carry it to the new engine. */
  hasContext?: boolean
  cliPermission?: CliPermissionLevel
  onCliSettings?: (settings: CliComposerSettings) => Promise<void>
  cliAccount?: string
  cliModel?: string
  cliEffort?: string
  /** Claude Code only: model/effort the subagents run with (empty = inherit the main agent's). */
  cliSubagentModel?: string
  cliSubagentEffort?: string
  /** Restart this chat's terminal with an update step (manual updates). */
  onCliUpdate?: () => void
  disabled?: boolean
}
/** One capsule for what shapes the next answer (engine, access, model, effort): flat segments split by hairlines instead of loose pills. */
const SEGMENTS = 'inline-flex min-w-0 max-w-full shrink-0 items-stretch gap-px overflow-hidden rounded-xl border border-whx-border bg-whx-border shadow-sm [&>*]:!min-h-8 [&>*]:!rounded-none [&>*]:!border-0 [&>*]:!bg-whx-muted [&>*]:!px-3 [&>*]:!shadow-none [&>*]:hover:!bg-whx-elevated [&>*]:focus-within:!ring-inset [&>*]:focus-visible:!ring-inset'
const ADD_ACCOUNT = '__add__'
const OTHER_MODEL = '__other__'
const effortLabel = (value?: string) => { const found = value ? CLI_EFFORTS('codex').find((item) => item.value === value) : undefined; return found ? uiText(found.label) : undefined }

export function EngineControl({ engine = 'whx', onEngine, cliPermission: savedPermission = 'full', cliAccount: account = 'default', cliModel: model = '', cliEffort: effort = '', cliSubagentModel: subagentModel = '', cliSubagentEffort: subagentEffort = '', onCliSettings, onCliUpdate, hasContext = false, disabled }: EngineControlProps) {
  const [open, setOpen] = useState(false)
  const [applying, setApplying] = useState(false)
  const [cliAccount, setAccount] = useState(account)
  const [cliPermission, setPermission] = useState(savedPermission)
  const [cliModel, setModel] = useState(model)
  const [cliEffort, setEffort] = useState(effort)
  const [cliSubagentModel, setSubagentModel] = useState(subagentModel)
  const [cliSubagentEffort, setSubagentEffort] = useState(subagentEffort)
  const onCliAccount = setAccount
  const onCliModel = useCallback((value: string, nextEffort?: string) => { setModel(value); if (nextEffort !== undefined) setEffort(nextEffort) }, [])
  const onCliEffort = setEffort
  const changeOpen = (next: boolean) => {
    if (applying) return
    if (next) { setAccount(account); setPermission(savedPermission); setModel(model); setEffort(effort); setSubagentModel(subagentModel); setSubagentEffort(subagentEffort); setError(''); setAdding(false); setCustomModel(undefined) }
    setOpen(next)
  }
  const apply = async () => {
    if (!onCliSettings || applying) return
    setApplying(true); setError('')
    try { await onCliSettings({ account: cliAccount, model: modelValue, effort: effortValue, ...(cli === 'claude' ? { subagentModel: cliSubagentModel, subagentEffort: cliSubagentEffort } : {}), permission: cliPermission }); setOpen(false) }
    catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)) }
    finally { setApplying(false) }
  }
  const [version, setVersion] = useState(0)
  const [adding, setAdding] = useState(false)
  const savingAccount = useRef(false)
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const [confirmUpdate, setConfirmUpdate] = useState(false)
  const [customModel, setCustomModel] = useState<string>()
  const [codexCatalog, setCodexCatalog] = useState<{ accountId: string; models: CliModelOption[] }>({ accountId: '', models: [] })
  const staleModelReset = useRef('')
  const staleEffortReset = useRef('')
  const cli = isCliEngine(engine) ? engine : undefined
  const accounts = useCliAccountProfiles(cli)
  void version
  const updateMode = cli ? loadCliSettings(cli).updateMode : 'manual'
  useEffect(() => {
    let active = true
    if (cli !== 'codex') return () => { active = false }
    void listCodexModels(cliAccount).then((models) => { if (active) setCodexCatalog({ accountId: cliAccount, models }) })
    return () => { active = false }
  }, [cli, cliAccount])
  const codexModels = cli === 'codex' && codexCatalog.accountId === cliAccount ? codexCatalog.models : []
  const defaultCodexModel = codexModels.find((item) => item.isDefault)
  const selectedCodexModel = cli === 'codex'
    ? codexModels.find((item) => item.id === cliModel) || (!cliModel ? defaultCodexModel : undefined)
    : undefined
  const effortChoices = cli ? cliEffortsForModel(cli, cli === 'codex' ? selectedCodexModel?.supportedReasoningEfforts : undefined) : []
  const unsupportedEffort = Boolean(cliEffort && selectedCodexModel?.supportedReasoningEfforts !== undefined && !selectedCodexModel.supportedReasoningEfforts.includes(cliEffort))
  const effortValue = unsupportedEffort ? '' : cliEffort
  const staleEffortKey = unsupportedEffort && selectedCodexModel ? `${selectedCodexModel.id}:${cliEffort}` : ''
  const withDefault = (label: string, value?: string) => value ? `${label} (${value})` : label
  const modelChoices = cli ? [
    ...CLI_MODELS[cli].map((item) => ({ value: item.value, label: item.value ? uiText(item.label) : withDefault(uiText(item.label), defaultCodexModel?.label) })),
    ...(cli === 'codex' ? codexModels.map((item) => ({ value: item.id, label: item.label })) : []),
  ] : []
  const staleModel = Boolean(cli && cliModel && Object.entries(CLI_MODELS).some(([otherEngine, models]) => otherEngine !== cli && models.some((item) => item.value === cliModel)))
  const modelValue = staleModel ? '' : cliModel
  const staleModelKey = staleModel && cli ? `${cli}:${cliModel}` : ''
  useEffect(() => {
    if (!staleModelKey) { staleModelReset.current = ''; return }
    if (!onCliModel || staleModelReset.current === staleModelKey) return
    staleModelReset.current = staleModelKey
    onCliModel('')
  }, [staleModelKey, onCliModel])
  useEffect(() => {
    if (!staleEffortKey) { staleEffortReset.current = ''; return }
    if (!onCliEffort || staleEffortReset.current === staleEffortKey) return
    staleEffortReset.current = staleEffortKey
    onCliEffort('')
  }, [staleEffortKey, onCliEffort])
  const modelOptions = [
    ...modelChoices,
    ...(modelValue && !modelChoices.some((item) => item.value === modelValue) ? [{ value: modelValue, label: modelValue }] : []),
    { value: OTHER_MODEL, label: uiText('Outro modelo…'), icon: <Icon name="code" size={16}/> },
  ]
  const chooseUpdateMode = (mode: CliUpdateMode) => { if (!cli) return; saveCliSettings(cli, { updateMode: mode }); setConfirmUpdate(false); setVersion((current) => current + 1) }
  const requestUpdate = () => { if (!confirmUpdate) { setConfirmUpdate(true); return } setConfirmUpdate(false); onCliUpdate?.() }
  const chooseAccount = (value: string) => {
    if (value === ADD_ACCOUNT) { setAdding(true); return }
    onCliAccount?.(value)
  }
  const chooseModel = (value: string) => {
    if (value === OTHER_MODEL) { setCustomModel(''); return }
    const nextModel = cli === 'codex' ? codexModels.find((item) => item.id === value) || (!value ? defaultCodexModel : undefined) : undefined
    const efforts = nextModel?.supportedReasoningEfforts
    if (cliEffort && efforts !== undefined && !efforts.includes(cliEffort)) onCliModel?.(value, '')
    else onCliModel?.(value)
  }
  const saveCustomModel = () => {
    const value = (customModel ?? '').trim()
    setCustomModel(undefined)
    if (/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/.test(value)) onCliModel?.(value)
  }
  const saveAccount = async () => {
    if (!cli || savingAccount.current) return
    savingAccount.current = true
    try {
      const saved = await saveCliAccountName(cli, label)
      setVersion((current) => current + 1); setAdding(false); setLabel(''); setError('')
      onCliAccount?.(saved.id)
    } catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)) }
    finally { savingAccount.current = false }
  }
  return <>
    <div className={SEGMENTS} role="group" aria-label={uiText('Engine e modelo')}>
    <EnginePicker value={engine} onChange={onEngine} hasContext={hasContext} disabled={disabled || applying}/>
    </div>
    {cli && <ControlPopover open={open} onOpenChange={changeOpen} label={uiText('Configurações da CLI')} description={uiText('Altere conta, modelo e esforço. Aplicar reinicia a CLI uma única vez.')} icon="settings" alignment="start">
      <div className="grid min-w-0 gap-3 [&_button[aria-haspopup]]:!w-full [&_button[aria-haspopup]>span:nth-child(2)]:!flex-1 [&_button[aria-haspopup]>span:nth-child(2)]:!text-left">
      <section className="grid gap-2.5 rounded-xl border border-whx-border-soft bg-whx-muted/40 p-3" aria-label={uiText('Acesso')}>
        <h3 className="m-0 flex items-center gap-1.5 text-whx-caption font-semibold uppercase tracking-wide text-whx-soft"><Icon name="agent" size={12}/>{uiText('Acesso')}</h3>
      <div className="grid gap-1.5"><span className="text-whx-caption font-medium text-whx-faint">{uiText('Conta')}</span>
    {cli && !adding && <CliChoiceMenu label={uiText('Conta da CLI')} title={uiText('Cada conta tem a sua própria pasta de credenciais isolada. Guarde as alterações com Aplicar.')}
      icon={<Icon name="agent" size={12}/>} value={cliAccount} disabled={disabled || applying} onChange={chooseAccount}
      options={[...accounts.map((item) => ({ value: item.id, label: item.label })), { value: ADD_ACCOUNT, label: uiText('Adicionar conta…'), description: uiText('Criar um perfil com credenciais isoladas.'), icon: <Icon name="plus" size={16}/> }]}/>}
    {cli && adding && <form className="inline-flex items-center gap-1" onSubmit={(event) => { event.preventDefault(); void saveAccount() }}>
      <input autoFocus aria-label={uiText('Nome da nova conta')} placeholder={uiText('Nome da conta')} value={label} maxLength={80}
        onChange={(event) => { setLabel(event.target.value); setError('') }} onKeyDown={(event) => { if (event.key === 'Escape') { setAdding(false); setLabel(''); setError('') } }}
        className="h-7 w-32 rounded-md border border-whx-border-soft bg-whx-surface px-2 text-whx-label text-whx-soft"/>
      <button type="submit" className="h-7 rounded-md border border-whx-border-soft px-2 text-whx-label text-whx-soft">{uiText('Adicionar')}</button>
      {error && <span role="alert" className="text-whx-caption text-whx-danger">{error}</span>}
    </form>}
      </div>
      <div className="grid gap-1.5"><span className="text-whx-caption font-medium text-whx-faint">{uiText('Permissões')}</span>
    <CliChoiceMenu label={uiText('Permissões da CLI')} title={uiText('Pedir aprovação · Aprovar por mim (aceitar edições) · Acesso total (sem pedidos, acesso direto ao computador). Guarde as alterações com Aplicar.')}
      icon={<span className={cliPermission === 'full' ? 'text-whx-warning' : ''}><Icon name="shield" size={13}/></span>} value={cliPermission} disabled={disabled || applying} onChange={setPermission}
      options={cliPermissionChoices(cli)}/>
      </div>
      </section>
      <section className="grid gap-2.5 rounded-xl border border-whx-border-soft bg-whx-muted/40 p-3" aria-label={uiText('Modelo')}>
        <h3 className="m-0 flex items-center gap-1.5 text-whx-caption font-semibold uppercase tracking-wide text-whx-soft"><Icon name="code" size={12}/>{uiText('Modelo')}</h3>
      <div className="grid gap-1.5"><span className="text-whx-caption font-medium text-whx-faint">{uiText('Modelo')}</span>
    {cli && customModel === undefined && <CliChoiceMenu label={uiText('Modelo da CLI')} title={uiText('Modelo usado pela CLI. Guarde as alterações com Aplicar.')}
      icon={<Icon name="code" size={12}/>} value={modelValue} disabled={disabled || applying} onChange={chooseModel}
      options={modelOptions}/>}
    {cli && customModel !== undefined && <form className="inline-flex items-center gap-1" onSubmit={(event) => { event.preventDefault(); saveCustomModel() }}>
      <input autoFocus aria-label={uiText('Identificador do modelo')} placeholder={uiText('ID do modelo')} value={customModel} maxLength={80}
        onChange={(event) => setCustomModel(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setCustomModel(undefined) }}
        className="h-7 w-40 rounded-md border border-whx-border-soft bg-whx-surface px-2 text-whx-label text-whx-soft"/>
      <button type="submit" className="h-7 rounded-md border border-whx-border-soft px-2 text-whx-label text-whx-soft">{uiText('Usar')}</button>
    </form>}
      </div>
      <div className="grid gap-1.5"><span className="text-whx-caption font-medium text-whx-faint">{uiText('Esforço')}</span>
    {cli && <CliChoiceMenu label={uiText('Esforço da CLI')} title={uiText('Esforço de raciocínio usado pela CLI. Guarde as alterações com Aplicar.')}
      icon={<Icon name="activity" size={12}/>} value={effortValue} disabled={disabled || applying} onChange={onCliEffort}
      options={cliEffortChoices(effortChoices.map((item) => item.value ? item : { ...item, label: withDefault(uiText(item.label), cli === 'codex' ? effortLabel(selectedCodexModel?.defaultReasoningEffort) : undefined) }))}/>}
      </div>
      </section>
      {cli === 'claude' && <section className="grid gap-2.5 rounded-xl border border-whx-border-soft bg-whx-muted/40 p-3" aria-label={uiText('Subagentes')}>
        <h3 className="m-0 flex items-center gap-1.5 text-whx-caption font-semibold uppercase tracking-wide text-whx-soft"><Icon name="agent" size={12}/>{uiText('Subagentes')}</h3>
      <div className="grid gap-1.5"><span className="text-whx-caption font-medium text-whx-faint">{uiText('Modelo')}</span>
        <CliChoiceMenu label={uiText('Modelo dos subagentes')} title={uiText('Modelo usado pelos subagentes novos. Em branco, herdam o do agente principal. Guarde as alterações com Aplicar.')}
          icon={<Icon name="code" size={12}/>} value={cliSubagentModel} disabled={disabled || applying} onChange={setSubagentModel}
          options={[...CLI_MODELS.claude.map((item) => ({ value: item.value, label: item.value ? uiText(item.label) : uiText('Herdar do agente principal') })), ...(cliSubagentModel && !CLI_MODELS.claude.some((item) => item.value === cliSubagentModel) ? [{ value: cliSubagentModel, label: cliSubagentModel }] : [])]}/>
      </div>
      <div className="grid gap-1.5"><span className="text-whx-caption font-medium text-whx-faint">{uiText('Esforço')}</span>
        <CliChoiceMenu label={uiText('Esforço dos subagentes')} title={uiText('Esforço de raciocínio usado pelos subagentes novos. Em branco, herdam o do agente principal. Guarde as alterações com Aplicar.')}
          icon={<Icon name="activity" size={12}/>} value={cliSubagentEffort} disabled={disabled || applying} onChange={setSubagentEffort}
          options={cliEffortChoices(CLI_EFFORTS('claude').map((item) => item.value ? item : { ...item, label: uiText('Herdar do agente principal') }))}/>
      </div>
      </section>}
      <section className="grid gap-2.5 rounded-xl border border-whx-border-soft bg-whx-muted/40 p-3" aria-label={uiText('Atualização')}>
        <h3 className="m-0 flex items-center gap-1.5 text-whx-caption font-semibold uppercase tracking-wide text-whx-soft"><Icon name="refresh" size={12}/>{uiText('Atualização')}</h3>
      <div className="grid gap-1.5"><span className="text-whx-caption font-medium text-whx-faint">{uiText('Modo')}</span>
    {cli && <CliChoiceMenu label={uiText('Atualização da CLI')} title={uiText('Manual: atualiza só quando o pedir. Automática: atualiza ao iniciar o terminal, no máximo uma vez por dia. O aviso de atualização da própria CLI nunca bloqueia o terminal.')}
      icon={<Icon name="refresh" size={12}/>} value={updateMode} disabled={disabled || applying} onChange={chooseUpdateMode}
      options={[{ value: 'manual', label: uiText('Manual'), description: uiText('Atualizar apenas quando o pedir.'), icon: <Icon name="cursor" size={16}/> }, { value: 'auto', label: uiText('Automática'), description: uiText('Verificar ao iniciar, no máximo uma vez por dia.'), icon: <Icon name="refresh" size={16}/> }]}/>}
      </div>
    {cli && updateMode === 'manual' && onCliUpdate && <button type="button" disabled={disabled || applying} onClick={requestUpdate} onBlur={() => setConfirmUpdate(false)}
      title={uiText('Atualiza a CLI e retoma a sessão. A CLI em execução é reiniciada.')}
      className={`inline-flex !min-h-8 w-full cursor-pointer items-center justify-center gap-1.5 !rounded-lg border !px-3 !py-0 !font-sans !text-whx-label font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-whx-accent disabled:cursor-not-allowed disabled:opacity-45 ${confirmUpdate ? 'border-whx-accent bg-whx-accent text-[color:var(--theme-bg)]' : '!border-whx-border !bg-whx-muted text-whx-text hover:!border-whx-accent/60'}`}><Icon name="refresh" size={12}/>{confirmUpdate ? uiText('Confirmar: atualizar e reiniciar') : uiText('Atualizar CLI')}</button>}
      </section>
      {error && !adding && <span role="alert" className="text-whx-caption text-whx-danger">{error}</span>}
      <button type="button" disabled={disabled || applying || adding || customModel !== undefined || !onCliSettings || (cliAccount === account && modelValue === model && effortValue === effort && cliSubagentModel === subagentModel && cliSubagentEffort === subagentEffort && cliPermission === savedPermission)} onClick={() => void apply()}
        className="!min-h-9 w-full cursor-pointer !rounded-xl !border-whx-accent !bg-whx-accent !px-3 !text-whx-label font-semibold !text-[color:var(--theme-bg)] shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45">{uiText(applying ? 'A aplicar…' : 'Aplicar')}</button>
      </div>
    </ControlPopover>}
  </>
}
