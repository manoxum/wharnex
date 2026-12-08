import { accountDisplayName } from '../../../lib/engine/profiles'
import { translate as uiText } from '../../../lib/workspace/localization'
import { AccountPrimaryActions, AccountUsageSummary, AccountUsageDetail, AccountSessionMenu } from './presentation'
import { useState } from 'react'
import { Button } from '../../presentation/workbench'
import { Icon } from '../../presentation/chrome/Icon'
import type { CliAccountProfile, CliEngine, CliUsage } from '../../../lib/engine'
import { weeklyQuota, usageFreshness, displayPercent, formatTokens, planLabel, type UsageView } from '../../../lib/engine'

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
  const weeklyTitle = `${usage ? usageFreshness(usage) : ''} · ${uiText('Weekly window')} · ${view === 'remaining' ? uiText('Restante').toLocaleLowerCase() : uiText('Usado').toLocaleLowerCase()}`
  const initials = accountDisplayName(account).trim().slice(0, 2).toUpperCase() || '?'
  return <div data-account={account.id} className={`@container/account group/account grid min-w-0 gap-5 ${expanded ? '' : `rounded-lg border border-whx-border-soft bg-whx-surface px-3 py-2.5`}`}>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className={`${rowButton} !opacity-100 disabled:!cursor-default`} onClick={() => { if (expanded === undefined) setOpen((state) => !state) }} aria-expanded={open} disabled={expanded !== undefined} aria-label={`${accountDisplayName(account)}: ${expanded === undefined ? 'detalhes' : 'account'}`}>
        <span className={`relative grid size-10 shrink-0 place-items-center rounded-lg text-whx-label font-semibold text-whx-text ${engine === 'codex' ? 'bg-whx-accent/20' : 'bg-whx-warning/20'}`} aria-hidden="true">
          {initials}
          <span className={`absolute -bottom-px -right-px size-2 rounded-full border border-solid border-whx-surface ${usage ? (online ? 'bg-whx-success' : 'bg-whx-warning') : 'bg-whx-border'}`}/>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex min-w-0 items-center gap-1.5">
            <strong className="min-w-0 truncate text-whx-label font-semibold text-whx-text">{accountDisplayName(account)}</strong>
            {usage?.plan && <span data-plan className="shrink-0 rounded-full bg-whx-accent/15 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-whx-accent" title={`${uiText("Plano:")} ${planLabel(usage.plan)}`}>{planLabel(usage.plan)}</span>}
          </span>
          <small className="block truncate text-whx-label text-whx-faint">{usage ? (online ? (expanded ? uiText('Signed in') : usage.today ? `${uiText('Hoje')} ${formatTokens(usage.today)}` : uiText('Sem uso hoje')) : uiText('Sem sessão')) : usageAvailable ? uiText('A verificar…') : uiText('Consumo indisponível')}{inUse ? ` · ${uiText('Em uso')}` : ''}</small>
        </span>
        {!expanded && weekly && <span className={`shrink-0 text-whx-label font-medium ${weeklyTone}`} title={weeklyTitle}>{usage?.limitsSource === 'recorded' ? '~' : ''}{displayPercent(weekly.usedPercent, view)}%</span>}
        {expanded === undefined && <span className={`text-whx-faint transition-transform ${open ? 'rotate-90' : ''}`}><Icon name="chevron" size={14}/></span>}
      </button>
      <div className="flex items-center gap-2"><AccountPrimaryActions online={online} inUse={inUse} canUse={canUse} onLogin={onLogin} onUse={onUse} onEdit={onEdit}/>{open && <AccountSessionMenu label={accountDisplayName(account)} online={online} onLogin={onLogin} onLogout={onLogout} onRemove={onRemove} onExport={onExport}/>}</div>
    </div>
    {!open && <div className="border-t border-whx-border-soft pt-2"><AccountUsageSummary usage={usage}/></div>}
    {error && <p role="alert" className="m-0 text-whx-label text-whx-danger">{error}</p>}
    {open && !usage && <p className="!m-0 border-t border-whx-border-soft pt-4 text-whx-label text-whx-faint">{usageAvailable ? uiText('A aguardar dados de consumo desta conta.') : uiText('Consumo indisponível neste navegador.')}</p>}
    {open && usage && <div className="grid min-w-0 gap-3 border-0">
      {!usage.plan && <p className="!m-0 !text-whx-caption !text-whx-faint">{uiText('Plano:')} <span>{uiText('não detetado')}</span> · {uiText(online ? 'the CLI has not reported it yet' : 'sign in to view it')}</p>}
      <AccountUsageDetail usage={usage} view={view} weeklyTitle={weeklyTitle}/>
      {engine === 'claude' && <p className="m-0 text-whx-caption text-whx-faint">{uiText("Últimas 5 horas:")} <strong className="text-whx-soft">{formatTokens(usage.last5h ?? 0)}</strong>{' '}{uiText("tokens. A cota é atualizada pela CLI enquanto trabalha; a última leitura mantém a data de recolha.")}</p>}
      {engine === 'claude' && !usage.limits && <div className="grid gap-2 text-whx-caption text-whx-faint">
        <span>{uiText("A CLI precisa de carregar o coletor de cotas. Reinicie-a neste chat e execute /usage para pedir uma leitura nativa.")}</span>
        {onActivateQuota && <Button onClick={onActivateQuota}>{uiText("Reiniciar CLI para ativar cotas")}</Button>}
      </div>}
      {usage.truncated && <p className="m-0 text-whx-caption text-whx-faint">{uiText("Só foram lidos os registos mais recentes.")}</p>}
    </div>}

  </div>
}
