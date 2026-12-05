import { translate as uiText } from '../../../lib/workspace/localization'
import { DefaultAccountSelect } from './DefaultAccountSelect'
import { useCliAccountProfiles, refreshCliAccountProfiles, saveCliAccountName, forgetCliAccountName } from '../../../lib/engine/profiles'
import { AccountSessionDialog } from './sharing'
import { useCallback, useEffect, useRef, useState } from 'react'
import { EngineIcon } from '../EngineIcon'
import { WorkbenchTabs } from '../../presentation/tabs'
import { AccountList } from './browser'
import { CliAccountCard } from './CliAccountCard'
import { AccountNameDialog } from './AccountNameDialog'
import type { ReactNode } from 'react'
import { Button, IconButton, PanelHeader } from '../../presentation/workbench'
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

export function CliAccountsDrawer({ session, activeEngine, activeAccountId = 'default', onUseAccount, onClose, panelOptions }: Props) {
  const [engine, setEngine] = useState<CliEngine>(isCliEngine(activeEngine) ? activeEngine : 'codex')
  const accounts = useCliAccountProfiles(engine)
  const [actionErrors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [loginFor, setLoginFor] = useState('')
  const [selectedId, setSelectedId] = useState('')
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
  useEffect(() => { setErrors({}); setSelectedId(''); setLoginFor(''); setEditing(undefined); setSharing(undefined) }, [engine])
  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), loginFor ? LOGIN_REFRESH_MS : REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [refresh, loginFor])

  const saveName = async (name: string) => {
    const saved = await saveCliAccountName(engine, name, editing && editing !== 'new' ? editing.id : undefined)
    if (latestEngine.current !== engine) return
    const next = saved.profiles
    if (editing === 'new') {
      setSelectedId(next[next.length - 1].id)
      if (session) setLoginFor(next[next.length - 1].id)
    }
    setEditing(undefined)
  }
  const chatUsesEngine = activeEngine === engine
  const selected = accounts.find(account => account.id === selectedId)

  return <section className="@container flex h-full min-h-0 flex-col gap-0 overflow-hidden bg-whx-bg p-0" aria-label="Contas CLI">
    <PanelHeader title="Contas e consumo" description="Agentes CLI ligados a este computador" icon="cli-agent" actions={<>
      <IconButton icon="refresh" label="Atualizar consumo" disabled={!available || loading} onClick={() => void refresh()}/>
      <Button tone="primary" icon="plus" onClick={() => setEditing('new')}>{uiText('Adicionar conta')}</Button>
      {panelOptions}
      {onClose && <IconButton icon="close" label="Fechar painel" onClick={onClose}/>}
    </>}/>
    <WorkbenchTabs label="Engine da CLI" value={engine} onChange={setEngine} className="!w-full !max-w-full !border-0 !bg-whx-surface !px-2 [&>[data-workbench-tab]]:!min-w-28"
      items={(['codex', 'claude'] as const).map((id) => ({ id, label: CLI_ENGINES[id].label, icon: <EngineIcon engine={id} size={15}/> }))}/>
    <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-whx-border-soft bg-whx-surface px-3 py-2">
    <details className="min-w-0 flex-1"><summary className="cursor-pointer text-whx-label text-whx-soft">Account preferences</summary><div className="py-3"><DefaultAccountSelect key={engine} engine={engine}/></div></details>
    <div role="group" aria-label="Vista do consumo" className="flex items-center gap-2 border-b border-whx-border-soft px-3 py-2 text-whx-label text-whx-faint">
      <span className="flex-1">{uiText('Mostrar limites como')}</span>
      {(['remaining', 'used'] as const).map((id) => <button key={id} type="button" aria-pressed={view === id} onClick={() => chooseView(id)}
        className={`!min-h-8 !cursor-pointer !rounded-lg !border !border-solid !px-3 !text-whx-label !font-medium ![box-shadow:none] ${view === id ? '!border-whx-accent/60 !bg-whx-accent/15 !text-whx-text' : '!border-whx-border-soft !bg-transparent !text-whx-soft hover:!bg-whx-muted'}`}>{uiText(id === 'remaining' ? 'Restante' : 'Usado')}</button>)}
    </div>
    </div>
    <div className="grid min-h-0 min-w-0 flex-1 content-start gap-2 overflow-auto pr-1">
    {!available && <p role="status" className="m-0 rounded-lg border border-solid border-whx-border-soft p-3 text-whx-label text-whx-faint">{uiText('O consumo das contas requer o Wharnex Desktop. Pode, mesmo assim, gerir os nomes das contas.')}</p>}
    <div className="mx-auto grid w-full max-w-[900px] gap-3 p-3">
    {selected && <div><Button icon="chevron" onClick={() => { setSelectedId(''); setLoginFor('') }}>All accounts</Button></div>}
    {!selected && <AccountList accounts={accounts} usage={usage} errors={errors} activeId={chatUsesEngine ? activeAccountId : undefined} onSelect={setSelectedId}/>}
    <ul className="m-0 grid list-none items-start gap-2 p-0">
      {(selected ? [selected] : []).map((account) => <li key={account.id} className="grid list-none gap-1.5">
        <CliAccountCard expanded usageAvailable={available} engine={engine} account={account} usage={usage[account.id]} error={errors[account.id]}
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
    </div>
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-whx-border-soft bg-whx-surface/50 px-3 py-2">
      <span className="text-whx-label text-whx-faint">{accounts.length} / 8 profiles · {CLI_ENGINES[engine].label}</span>
      <Button icon="download" disabled={!available || accounts.length >= 8} onClick={() => setSharing('import')}>{uiText('Importar sessão')}</Button>
    </div>
    </div>
    {sharing && <AccountSessionDialog key={`${engine}:${sharing === 'import' ? 'import' : sharing.id}`} engine={engine} account={sharing === 'import' ? undefined : sharing}
      onClose={() => setSharing(undefined)} onImported={async (id, label) => {
        await saveCliAccountName(engine, label, id)
        void refresh()
      }}/>}
    {editing && <AccountNameDialog key={`${engine}:${editing === 'new' ? 'new' : editing.id}`} initial={editing === 'new' ? undefined : editing.label} onSave={saveName} onClose={() => setEditing(undefined)}/>}

  </section>
}
