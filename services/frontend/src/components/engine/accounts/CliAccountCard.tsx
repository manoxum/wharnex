import { accountDisplayName } from '../../../lib/engine/profiles'
import { translate as uiText } from '../../../lib/workspace/localization'
import { AccountPrimaryActions, AccountUsageSummary } from './presentation'
import { AccountCardActions } from './AccountCardActions'
import { useState } from 'react'
import { Button } from '../../presentation/workbench'
import { Icon } from '../../presentation/chrome/Icon'
import type { CliAccountProfile, CliEngine, CliUsage } from '../../../lib/engine'
import { quotaWindowLabel, weeklyQuota, usageFreshness, displayPercent, formatTokens, planLabel, type UsageView } from '../../../lib/engine'
import { RingMeter, UsageSpark } from './RingMeter'

type Props = {
  expanded?: boolean
  usageAvailable?: boolean
  engine: CliEngine; account: CliAccountProfile; usage?: CliUsage; error?: string; inUse: boolean; canUse: boolean; view?: UsageView; onActivateQuota?: () => void
  onExport?: () => void; onEdit?: () => void; onUse: () => void; onLogin: () => void; onLogout?: () => void; onRemove?: () => void
}
const rowButton = '!flex !min-w-0 !flex-1 !cursor-pointer !items-center !gap-2.5 !border-0 !bg-transparent !p-0 !text-left ![box-shadow:none]'

/** One account as a compact row; details and actions open on demand. */

export function CliAccountCard({ expanded, usageAvailable = true, engine, account, usage, error, inUse, canUse, view = 'remaining', onUse, onLogin, onLogout, onRemove, onEdit, onExport, onActivateQuota }: Props) {
  const [localOpen, setOpen] = useState(false)
  const open = expanded ?? localOpen
  const online = usage?.loggedIn === true
  const weekly = weeklyQuota(usage?.limits)
  const weeklyTone = !weekly ? '' : weekly.usedPercent >= 90 ? 'text-whx-danger' : weekly.usedPercent >= 70 ? 'text-whx-warning' : 'text-whx-soft'
  const initials = accountDisplayName(account).trim().slice(0, 2).toUpperCase() || '?'
  return <div data-account={account.id} className={`group/account grid gap-2 rounded-xl border border-solid bg-whx-surface px-3 py-2.5 ${inUse ? 'border-whx-accent/50' : 'border-whx-border-soft hover:border-whx-border'}`}>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className={`${rowButton} !opacity-100 disabled:!cursor-default`} onClick={() => { if (expanded === undefined) setOpen((state) => !state) }} aria-expanded={open} disabled={expanded !== undefined} aria-label={`${accountDisplayName(account)}: ${expanded === undefined ? 'detalhes' : 'account'}`}>
        <span className={`relative grid size-9 shrink-0 place-items-center rounded-xl text-whx-label font-semibold text-whx-text ${engine === 'codex' ? 'bg-whx-accent/20' : 'bg-whx-warning/20'}`} aria-hidden="true">
          {initials}
          <span className={`absolute -bottom-px -right-px size-2 rounded-full border border-solid border-whx-surface ${usage ? (online ? 'bg-whx-success' : 'bg-whx-warning') : 'bg-whx-border'}`}/>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex min-w-0 items-center gap-1.5">
            <strong className="min-w-0 truncate text-whx-body font-semibold text-whx-text">{accountDisplayName(account)}</strong>
            {usage?.plan && <span data-plan className="shrink-0 rounded-full bg-whx-accent/15 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-whx-accent" title={`Plano ${planLabel(usage.plan)}`}>{planLabel(usage.plan)}</span>}
          </span>
          <small className="block truncate text-whx-label text-whx-faint">{usage ? (online ? (usage.today ? `${uiText('Hoje')} ${formatTokens(usage.today)}` : uiText('Sem uso hoje')) : uiText('Sem sessão')) : usageAvailable ? uiText('A verificar…') : uiText('Consumo indisponível')}{inUse ? ` · ${uiText('Em uso')}` : ''}</small>
        </span>
        {weekly && <span className={`shrink-0 text-whx-label font-medium ${weeklyTone}`} title={`${usage ? usageFreshness(usage) : ''} · ${uiText('Weekly window')} · ${view === 'remaining' ? uiText('Restante').toLocaleLowerCase() : uiText('Usado').toLocaleLowerCase()}`}>{usage?.limitsSource === 'recorded' ? '~' : ''}{displayPercent(weekly.usedPercent, view)}%</span>}
        {expanded === undefined && <span className={`text-whx-faint transition-transform ${open ? 'rotate-90' : ''}`}><Icon name="chevron" size={14}/></span>}
      </button>
      <AccountPrimaryActions online={online} inUse={inUse} canUse={canUse} onLogin={onLogin} onUse={onUse} onEdit={onEdit}/>
    </div>
    {!open && <div className="border-t border-whx-border-soft pt-2"><AccountUsageSummary usage={usage}/></div>}
    {error && <p role="alert" className="m-0 text-whx-label text-whx-danger">{error}</p>}
    {open && !usage && <p className="!m-0 border-t border-whx-border-soft pt-4 text-whx-label text-whx-faint">{usageAvailable ? uiText('A aguardar dados de consumo desta conta.') : uiText('Consumo indisponível neste navegador.')}</p>}
    {open && usage && <div className="grid gap-2.5 border-0 border-t border-solid border-whx-border-soft pt-2.5">
      <p className="m-0 text-whx-label text-whx-faint">{uiText("Plano:")} <strong className="text-whx-soft">{usage.plan ? planLabel(usage.plan) : uiText('não detetado')}</strong>{usage.plan ? '' : online ? ' · ' + uiText('the CLI has not reported it yet') : ' · ' + uiText('sign in to view it')}</p>
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-whx-border-soft bg-whx-border-soft text-center">
        {([['Hoje', usage.today], ['7 dias', usage.last7d], ['30 dias', usage.last30d]] as const).map(([name, value]) =>
          <div key={name} className="bg-whx-side px-3 py-3"><small className="block text-whx-label text-whx-faint">{uiText(name)}</small><strong className="text-whx-label font-semibold text-whx-text">{formatTokens(value)}</strong></div>)}
      </div>
      <UsageSpark days={usage.days}/>
      {usage.limits && usageFreshness(usage) && <small className="text-whx-caption text-whx-faint">{usageFreshness(usage)}</small>}
      {(usage.limits ? <div className="flex flex-wrap gap-x-4 gap-y-2"><RingMeter label={quotaWindowLabel(usage.limits.primary, 'primary').label} limit={usage.limits.primary} view={view}/><RingMeter label={quotaWindowLabel(usage.limits.secondary, 'secondary').label} limit={usage.limits.secondary} view={view}/></div>
        : <p className="m-0 text-whx-caption text-whx-faint">{uiText("Ainda sem limites registados para esta conta.")}</p>)}
      {engine === 'claude' && <p className="m-0 text-whx-caption text-whx-faint">{uiText("Últimas 5 horas:")} <strong className="text-whx-soft">{formatTokens(usage.last5h ?? 0)}</strong>{' '}{uiText("tokens. A cota é atualizada pela CLI enquanto trabalha; a última leitura mantém a data de recolha.")}</p>}
      {engine === 'claude' && !usage.limits && <div className="grid gap-2 text-whx-caption text-whx-faint">
        <span>{uiText("A CLI precisa de carregar o coletor de cotas. Reinicie-a neste chat e execute /usage para pedir uma leitura nativa.")}</span>
        {onActivateQuota && <Button onClick={onActivateQuota}>{uiText("Reiniciar CLI para ativar cotas")}</Button>}
      </div>}
      {usage.truncated && <p className="m-0 text-whx-caption text-whx-faint">{uiText("Só foram lidos os registos mais recentes.")}</p>}
    </div>}
    {open && <AccountCardActions label={accountDisplayName(account)} online={online} inUse={inUse} canUse={canUse} onUse={onUse} onLogin={onLogin} onLogout={onLogout} onRemove={onRemove} onExport={onExport}/>}
  </div>
}
