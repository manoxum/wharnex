import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../../presentation/chrome/Icon'
import { EngineIcon } from '../EngineIcon'
import { WorkbenchTabs } from '../../presentation/tabs'
import { CliAccountCard } from './CliAccountCard'
import { CliLoginPanel } from './CliLoginPanel'
import { CLI_ENGINES, addCliAccount, adoptCliAccounts, cliUsageAvailable, isCliEngine, listCliAccountsOnDisk, loadCliAccounts, loadUsageView, logoutCliAccount, saveUsageView, readCliUsage, removeCliAccount, type CliAccountProfile, type CliEngine, type CliUsage, type PlannerEngine, type UsageView } from '../../../lib/engine'
import type { Session } from '../../../types'

type Props = {
  session?: Session
  /** Engine and account of the active chat, so the matching tab opens and "use here" can switch the account. */
  activeEngine?: PlannerEngine; activeAccountId?: string
  onUseAccount?: (accountId: string) => void; onClose?: () => void
}
const REFRESH_MS = 60_000
const LOGIN_REFRESH_MS = 4_000
const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason)
const iconButton = '!grid !size-8 !cursor-pointer !place-items-center !rounded-full !border !border-solid !border-whx-border-soft !bg-transparent !p-0 !text-whx-soft ![box-shadow:none] transition-colors hover:!bg-whx-muted disabled:!opacity-45'

export function CliAccountsDrawer({ session, activeEngine, activeAccountId = 'default', onUseAccount, onClose }: Props) {
  const [engine, setEngine] = useState<CliEngine>(isCliEngine(activeEngine) ? activeEngine : 'codex')
  const [accounts, setAccounts] = useState<CliAccountProfile[]>(() => loadCliAccounts(engine))
  const [usage, setUsage] = useState<Record<string, CliUsage>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [loginFor, setLoginFor] = useState('')
  const [label, setLabel] = useState('')
  const [formError, setFormError] = useState('')
  const available = cliUsageAvailable()
  const [view, setView] = useState<UsageView>(() => loadUsageView())
  const chooseView = (next: UsageView) => { setView(next); saveUsageView(next) }
  const fail = (id: string, reason: unknown) => setErrors((current) => ({ ...current, [id]: message(reason) }))
  const logout = async (id: string) => { try { await logoutCliAccount(engine, id); if (loginFor === id) setLoginFor(''); await refresh() } catch (reason) { fail(id, reason) } }

  const refresh = useCallback(async () => {
    if (!available) return
    setLoading(true)
    // Profiles created earlier or elsewhere show up too, so the list always matches what is on disk.
    const list = adoptCliAccounts(engine, await listCliAccountsOnDisk(engine))
    setAccounts(list)
    const results = await Promise.allSettled(list.map((account) => readCliUsage(engine, account.id)))
    const nextUsage: Record<string, CliUsage> = {}, nextErrors: Record<string, string> = {}
    results.forEach((result, index) => { if (result.status === 'fulfilled') nextUsage[list[index].id] = result.value; else nextErrors[list[index].id] = message(result.reason) })
    setUsage(nextUsage); setErrors(nextErrors); setLoading(false)
  }, [engine, available])

  useEffect(() => { setAccounts(loadCliAccounts(engine)); setUsage({}); setErrors({}); setLoginFor('') }, [engine])
  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), loginFor ? LOGIN_REFRESH_MS : REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [refresh, loginFor])

  const add = () => {
    try {
      const next = addCliAccount(engine, label)
      setAccounts(next); setLabel(''); setFormError('')
      if (session) setLoginFor(next[next.length - 1].id) // a new account starts with its login
      void refresh()
    } catch (reason) { setFormError(message(reason)) }
  }
  const chatUsesEngine = activeEngine === engine

  return <section className="flex h-full min-h-0 flex-col gap-3 overflow-auto p-3" aria-label="Contas CLI">
    <header className="whx-panel-heading flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-xl bg-whx-accent/15 text-whx-accent"><Icon name="cli-agent" size={18}/></span>
      <div className="min-w-0 flex-1 leading-tight"><h2 className="m-0 text-[calc(14px*var(--ui-font-scale,1))] font-semibold text-whx-text">Contas e consumo</h2>
        <small className="text-whx-caption text-whx-faint">Agentes CLI ligados a este computador</small></div>
      <button type="button" onClick={() => void refresh()} disabled={!available || loading} aria-label="Atualizar consumo" title="Atualizar consumo" className={iconButton}><Icon name="refresh" size={14}/></button>
      {onClose && <button type="button" onClick={onClose} aria-label="Fechar painel" className={iconButton}><Icon name="close" size={14}/></button>}
    </header>
    <WorkbenchTabs label="Engine da CLI" value={engine} onChange={setEngine} className="w-full justify-stretch rounded-xl bg-whx-muted/50 p-1 [&>[data-workbench-tab]]:flex-1 [&>[data-workbench-tab]]:justify-center"
      items={(['codex', 'claude'] as const).map((id) => ({ id, label: CLI_ENGINES[id].label, icon: <EngineIcon engine={id} size={15}/> }))}/>
    <div role="group" aria-label="Vista do consumo" className="flex items-center gap-2 text-whx-caption text-whx-faint">
      <span className="flex-1">Mostrar limites como</span>
      {(['remaining', 'used'] as const).map((id) => <button key={id} type="button" aria-pressed={view === id} onClick={() => chooseView(id)}
        className={`!h-6 !cursor-pointer !rounded-full !border !border-solid !px-3 !text-whx-caption !font-medium ![box-shadow:none] ${view === id ? '!border-whx-accent/60 !bg-whx-accent/15 !text-whx-text' : '!border-whx-border-soft !bg-transparent !text-whx-soft hover:!bg-whx-muted'}`}>{id === 'remaining' ? 'Restante' : 'Usado'}</button>)}
    </div>
    {!available && <p role="status" className="m-0 rounded-xl border border-solid border-whx-border-soft p-3 text-whx-caption text-whx-faint">O consumo das contas requer o Wharnex Desktop. Pode, mesmo assim, gerir os nomes das contas.</p>}
    <ul className="m-0 grid list-none gap-1.5 p-0">
      {accounts.map((account) => <li key={account.id} className="grid list-none gap-1.5">
        <CliAccountCard engine={engine} account={account} usage={usage[account.id]} error={errors[account.id]}
          view={view} inUse={chatUsesEngine && activeAccountId === account.id} canUse={chatUsesEngine && Boolean(onUseAccount)} onUse={() => onUseAccount?.(account.id)}
          onLogin={() => setLoginFor(loginFor === account.id ? '' : account.id)} onLogout={available ? () => void logout(account.id) : undefined}
          onRemove={account.id === 'default' ? undefined : () => { void (async () => {
            if (usage[account.id]?.loggedIn) { try { await logoutCliAccount(engine, account.id) } catch (reason) { fail(account.id, reason); return } }
            setAccounts(removeCliAccount(engine, account.id)); if (loginFor === account.id) setLoginFor(''); void refresh()
          })() }}/>
        {loginFor === account.id && session && <CliLoginPanel key={`${engine}:${account.id}`} session={session} engine={engine} accountId={account.id} label={account.label}
          loggedIn={usage[account.id]?.loggedIn === true} onDone={() => { setLoginFor(''); void refresh() }}/>}
      </li>)}
    </ul>
    <form className="grid gap-1.5 rounded-xl border border-dashed border-whx-border-soft p-2.5" onSubmit={(event) => { event.preventDefault(); add() }}>
      <label className="text-whx-label font-medium text-whx-text" htmlFor="cli-account-name">Nova conta {CLI_ENGINES[engine].label}</label>
      <div className="flex gap-2">
        <input id="cli-account-name" value={label} maxLength={80} placeholder="Nome da conta" onChange={(event) => { setLabel(event.target.value); setFormError('') }}
          className="!h-9 min-w-0 flex-1 !rounded-lg !border !border-solid !border-whx-border-soft !bg-whx-surface !px-3 text-whx-label !text-whx-text ![box-shadow:none] placeholder:!text-whx-faint"/>
        <button type="submit" className="!h-9 !cursor-pointer !rounded-lg !border-0 !bg-whx-accent !px-4 text-whx-label !font-semibold !text-white ![box-shadow:none] hover:!opacity-90">Adicionar</button>
      </div>
      {formError && <span role="alert" className="text-whx-caption text-whx-danger">{formError}</span>}
      <p className="m-0 text-whx-caption text-whx-faint">Cada conta tem a sua pasta de credenciais isolada. Depois de adicionar, o login abre aqui mesmo, na página do fornecedor.</p>
    </form>
  </section>
}
