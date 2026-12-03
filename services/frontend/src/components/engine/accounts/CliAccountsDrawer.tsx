import { DefaultAccountSelect } from './DefaultAccountSelect'
import { useCliAccountProfiles, refreshCliAccountProfiles, saveCliAccountName, forgetCliAccountName } from '../../../lib/engine/profiles'
import { AccountSessionDialog } from './sharing'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../../presentation/chrome/Icon'
import { EngineIcon } from '../EngineIcon'
import { WorkbenchTabs } from '../../presentation/tabs'
import { CliAccountCard } from './CliAccountCard'
import { AccountNameDialog } from './AccountNameDialog'
import type { ReactNode } from 'react'
import { Button } from '../../presentation/workbench'
import { CliLoginPanel } from './CliLoginPanel'
import { CLI_ENGINES, cliUsageAvailable, isCliEngine, loadUsageView, logoutCliAccount, saveUsageView, refreshCliAccountUsage, useCliUsageCatalog, type CliAccountProfile, type CliEngine, type PlannerEngine, type UsageView } from '../../../lib/engine'
import type { Session } from '../../../types'

type Props = {
  panelOptions?: ReactNode
  session?: Session
  /** Engine and account of the active chat, so the matching tab opens and "use here" can switch the account. */
  activeEngine?: PlannerEngine; activeAccountId?: string
  onUseAccount?: (accountId: string) => void; onClose?: () => void
}
const REFRESH_MS = 60_000
const LOGIN_REFRESH_MS = 4_000
const message = (reason: unknown) => reason instanceof Error ? reason.message : String(reason)
const iconButton = '!grid !size-8 !cursor-pointer !place-items-center !rounded-full !border !border-solid !border-whx-border-soft !bg-transparent !p-0 !text-whx-soft ![box-shadow:none] transition-colors hover:!bg-whx-muted disabled:!opacity-45'

export function CliAccountsDrawer({ session, activeEngine, activeAccountId = 'default', onUseAccount, onClose, panelOptions }: Props) {
  const [engine, setEngine] = useState<CliEngine>(isCliEngine(activeEngine) ? activeEngine : 'codex')
  const accounts = useCliAccountProfiles(engine)
  const [actionErrors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [loginFor, setLoginFor] = useState('')
  const [sharing, setSharing] = useState<CliAccountProfile | 'import'>()
  const [editing, setEditing] = useState<CliAccountProfile | 'new'>()
  const available = cliUsageAvailable()
  const { usage, errors: usageErrors } = useCliUsageCatalog(engine, accounts.map((account) => account.id), activeEngine === engine ? activeAccountId : undefined)
  const errors = { ...usageErrors, ...actionErrors }
  const latestEngine = useRef(engine)
  latestEngine.current = engine
  const refreshing = useRef(new Set<CliEngine>())
  const [view, setView] = useState<UsageView>(() => loadUsageView())
  const chooseView = (next: UsageView) => { setView(next); saveUsageView(next) }
  const fail = (id: string, reason: unknown) => setErrors((current) => ({ ...current, [id]: message(reason) }))
  const logout = async (id: string) => { try { await logoutCliAccount(engine, id); if (loginFor === id) setLoginFor(''); await refresh() } catch (reason) { fail(id, reason) } }

  const refresh = useCallback(async () => {
    if (!available || refreshing.current.has(engine)) return
    refreshing.current.add(engine)
    setLoading(true)
    try {
      const list = await refreshCliAccountProfiles(engine)
      if (latestEngine.current !== engine) return
      await Promise.allSettled(list.map((account) => refreshCliAccountUsage(engine, account.id)))
    } catch (reason) { fail('default', reason) } finally {
      refreshing.current.delete(engine)
      if (latestEngine.current === engine) setLoading(false)
    }
  }, [engine, available])

  useEffect(() => { if (isCliEngine(activeEngine)) setEngine(activeEngine) }, [activeEngine])
  useEffect(() => { setErrors({}); setLoginFor(''); setEditing(undefined); setSharing(undefined) }, [engine])
  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), loginFor ? LOGIN_REFRESH_MS : REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [refresh, loginFor])

  const saveName = async (name: string) => {
    const saved = await saveCliAccountName(engine, name, editing && editing !== 'new' ? editing.id : undefined)
    if (latestEngine.current !== engine) return
    const next = saved.profiles
    if (editing === 'new' && session) setLoginFor(next[next.length - 1].id)
    setEditing(undefined)
  }
  const chatUsesEngine = activeEngine === engine

  return <section className="flex h-full min-h-0 flex-col gap-3 overflow-auto p-3" aria-label="Contas CLI">
    <header className="flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-xl bg-whx-accent/15 text-whx-accent"><Icon name="cli-agent" size={18}/></span>
      <div className="min-w-0 flex-1 leading-tight"><h2 className="m-0 text-[calc(14px*var(--ui-font-scale,1))] font-semibold text-whx-text">Contas e consumo</h2>
        <small className="text-whx-caption text-whx-faint">Agentes CLI ligados a este computador</small></div>
      <button type="button" onClick={() => void refresh()} disabled={!available || loading} aria-label="Atualizar consumo" title="Atualizar consumo" className={iconButton}><Icon name="refresh" size={14}/></button>
      {panelOptions}
      {onClose && <button type="button" onClick={onClose} aria-label="Fechar painel" className={iconButton}><Icon name="close" size={14}/></button>}
    </header>
    <WorkbenchTabs label="Engine da CLI" value={engine} onChange={setEngine} className="w-full justify-stretch rounded-xl bg-whx-muted/50 p-1 [&>[data-workbench-tab]]:flex-1 [&>[data-workbench-tab]]:justify-center"
      items={(['codex', 'claude'] as const).map((id) => ({ id, label: CLI_ENGINES[id].label, icon: <EngineIcon engine={id} size={15}/> }))}/>
    <DefaultAccountSelect key={engine} engine={engine}/>
    <div role="group" aria-label="Vista do consumo" className="flex items-center gap-2 text-whx-caption text-whx-faint">
      <span className="flex-1">Mostrar limites como</span>
      {(['remaining', 'used'] as const).map((id) => <button key={id} type="button" aria-pressed={view === id} onClick={() => chooseView(id)}
        className={`!h-6 !cursor-pointer !rounded-full !border !border-solid !px-3 !text-whx-caption !font-medium ![box-shadow:none] ${view === id ? '!border-whx-accent/60 !bg-whx-accent/15 !text-whx-text' : '!border-whx-border-soft !bg-transparent !text-whx-soft hover:!bg-whx-muted'}`}>{id === 'remaining' ? 'Restante' : 'Usado'}</button>)}
    </div>
    {!available && <p role="status" className="m-0 rounded-xl border border-solid border-whx-border-soft p-3 text-whx-caption text-whx-faint">O consumo das contas requer o Wharnex Desktop. Pode, mesmo assim, gerir os nomes das contas.</p>}
    <ul className="m-0 grid list-none gap-1.5 p-0">
      {accounts.map((account) => <li key={account.id} className="grid list-none gap-1.5">
        <CliAccountCard engine={engine} account={account} usage={usage[account.id]} error={errors[account.id]}
          onActivateQuota={engine === 'claude' && chatUsesEngine && activeAccountId === account.id && onUseAccount ? () => onUseAccount(account.id) : undefined}
          onExport={available ? () => setSharing(account) : undefined} onEdit={() => setEditing(account)} view={view} inUse={chatUsesEngine && activeAccountId === account.id} canUse={chatUsesEngine && Boolean(onUseAccount)} onUse={() => onUseAccount?.(account.id)}
          onLogin={() => setLoginFor(loginFor === account.id ? '' : account.id)} onLogout={available ? () => void logout(account.id) : undefined}
          onRemove={account.id === 'default' ? undefined : () => { void (async () => {
            try {
              if (usage[account.id]?.loggedIn) await logoutCliAccount(engine, account.id)
              await forgetCliAccountName(engine, account.id)
              if (loginFor === account.id) setLoginFor('')
              void refresh()
            } catch (reason) { fail(account.id, reason) }
          })() }}/>
        {loginFor === account.id && session && <CliLoginPanel key={`${engine}:${account.id}`} session={session} engine={engine} accountId={account.id} label={account.label}
          loggedIn={usage[account.id]?.loggedIn === true} onDone={() => { setLoginFor(''); void refresh() }}/>}
      </li>)}
    </ul>
    <div className="flex flex-wrap gap-2">
      <Button icon="plus" onClick={() => setEditing('new')}>Adicionar conta</Button>
      <Button icon="download" disabled={!available || accounts.length >= 8} onClick={() => setSharing('import')}>Importar sessão</Button>
    </div>
    {sharing && <AccountSessionDialog key={`${engine}:${sharing === 'import' ? 'import' : sharing.id}`} engine={engine} account={sharing === 'import' ? undefined : sharing}
      onClose={() => setSharing(undefined)} onImported={async (id, label) => {
        await saveCliAccountName(engine, label, id)
        void refresh()
      }}/>}
    {editing && <AccountNameDialog key={`${engine}:${editing === 'new' ? 'new' : editing.id}`} initial={editing === 'new' ? undefined : editing.label} onSave={saveName} onClose={() => setEditing(undefined)}/>}

  </section>
}
