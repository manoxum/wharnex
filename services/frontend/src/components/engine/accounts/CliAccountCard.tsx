import { AccountCardActions } from './AccountCardActions'
import { useState } from 'react'
import { Icon } from '../../presentation/chrome/Icon'
import type { CliAccountProfile, CliEngine, CliUsage } from '../../../lib/engine'
import { quotaWindowLabel, weeklyQuota, usageFreshness, displayPercent, formatTokens, planLabel, type UsageView } from '../../../lib/engine'
import { RingMeter, UsageSpark } from './RingMeter'

type Props = {
  engine: CliEngine; account: CliAccountProfile; usage?: CliUsage; error?: string; inUse: boolean; canUse: boolean; view?: UsageView; onActivateQuota?: () => void
  onExport?: () => void; onEdit?: () => void; onUse: () => void; onLogin: () => void; onLogout?: () => void; onRemove?: () => void
}
const pill = '!h-6 !min-h-0 !cursor-pointer !rounded-full !border !border-solid !border-whx-border-soft !bg-transparent !px-2.5 !text-whx-caption !font-medium !text-whx-soft ![box-shadow:none] transition-colors hover:!bg-whx-muted disabled:!cursor-not-allowed disabled:!opacity-45'
const primary = '!h-6 !min-h-0 !cursor-pointer !rounded-full !border-0 !bg-whx-accent !px-3 !text-whx-caption !font-semibold !text-white ![box-shadow:none] transition-opacity hover:!opacity-90'
const rowButton = '!flex !min-w-0 !flex-1 !cursor-pointer !items-center !gap-2.5 !border-0 !bg-transparent !p-0 !text-left ![box-shadow:none]'

/** One account as a compact row; details and actions open on demand. */

export function CliAccountCard({ engine, account, usage, error, inUse, canUse, view = 'remaining', onUse, onLogin, onLogout, onRemove, onEdit, onExport, onActivateQuota }: Props) {
  const [open, setOpen] = useState(false)
  const online = usage?.loggedIn === true
  const weekly = weeklyQuota(usage?.limits)
  const weeklyTone = !weekly ? '' : weekly.usedPercent >= 90 ? 'text-whx-danger' : weekly.usedPercent >= 70 ? 'text-whx-warning' : 'text-whx-soft'
  const initials = account.label.trim().slice(0, 2).toUpperCase() || '?'
  return <div data-account={account.id} className={`grid gap-2 rounded-xl border border-solid bg-whx-surface px-2.5 py-2 ${inUse ? 'border-whx-accent/60' : 'border-whx-border-soft'}`}>
    <div className="flex items-center gap-2">
      <button type="button" className={rowButton} onClick={() => setOpen((state) => !state)} aria-expanded={open} aria-label={`${account.label}: detalhes`}>
        <span className={`relative grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-whx-text ${engine === 'codex' ? 'bg-whx-accent/20' : 'bg-[#d97757]/25'}`} aria-hidden="true">
          {initials}
          <span className={`absolute -bottom-px -right-px size-2 rounded-full border border-solid border-whx-surface ${usage ? (online ? 'bg-emerald-400' : 'bg-amber-400') : 'bg-whx-border'}`}/>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex min-w-0 items-center gap-1.5">
            <strong className="min-w-0 truncate text-whx-label font-medium text-whx-text">{account.label}</strong>
            {usage?.plan && <span data-plan className="shrink-0 rounded-full bg-whx-accent/15 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-whx-accent" title={`Plano ${planLabel(usage.plan)}`}>{planLabel(usage.plan)}</span>}
          </span>
          <small className="block truncate text-whx-caption text-whx-faint">{usage ? (online ? (usage.today ? `Hoje ${formatTokens(usage.today)}` : 'Sem uso hoje') : 'Sem sessão') : 'A verificar…'}{inUse ? ' · em uso' : ''}</small>
        </span>
        {weekly && <span className={`shrink-0 text-whx-caption font-medium ${weeklyTone}`} title={`${usage ? usageFreshness(usage) : ''} · Janela semanal · ${view === 'remaining' ? 'restante' : 'usado'}`}>{usage?.limitsSource === 'recorded' ? '~' : ''}{displayPercent(weekly.usedPercent, view)}%</span>}
        <Icon name="chevron" size={11}/>
      </button>
      {usage && !online && <button type="button" className={primary} onClick={onLogin}>Entrar</button>}
      {online && !inUse && canUse && <button type="button" className={pill} onClick={onUse} title="A CLI deste chat passa a usar esta conta">Usar</button>}
    </div>
    {error && <p role="alert" className="m-0 text-whx-caption text-whx-danger">{error}</p>}
    {open && usage && <div className="grid gap-2.5 border-0 border-t border-solid border-whx-border-soft pt-2.5">
      <p className="m-0 text-whx-caption text-whx-faint">Plano: <strong className="text-whx-soft">{usage.plan ? planLabel(usage.plan) : 'não detetado'}</strong>{usage.plan ? '' : online ? ' · a CLI ainda não o indicou' : ' · inicie sessão para o ver'}</p>
      <div className="grid grid-cols-3 gap-1.5 text-center">
        {([['Hoje', usage.today], ['7 dias', usage.last7d], ['30 dias', usage.last30d]] as const).map(([name, value]) =>
          <div key={name} className="rounded-lg bg-whx-muted/50 px-2 py-1"><small className="block text-whx-caption text-whx-faint">{name}</small><strong className="text-whx-label font-semibold text-whx-text">{formatTokens(value)}</strong></div>)}
      </div>
      <UsageSpark days={usage.days}/>
      {usage.limits && usageFreshness(usage) && <small className="text-whx-caption text-whx-faint">{usageFreshness(usage)}</small>}
      {(usage.limits ? <div className="flex flex-wrap gap-x-4 gap-y-2"><RingMeter label={quotaWindowLabel(usage.limits.primary, 'primary').label} limit={usage.limits.primary} view={view}/><RingMeter label={quotaWindowLabel(usage.limits.secondary, 'secondary').label} limit={usage.limits.secondary} view={view}/></div>
        : <p className="m-0 text-whx-caption text-whx-faint">Ainda sem limites registados para esta conta.</p>)}
      {engine === 'claude' && <p className="m-0 text-whx-caption text-whx-faint">Últimas 5 horas: <strong className="text-whx-soft">{formatTokens(usage.last5h ?? 0)}</strong> tokens. A cota é atualizada pela CLI enquanto trabalha; a última leitura mantém a data de recolha.</p>}
      {engine === 'claude' && !usage.limits && <div className="grid gap-2 text-whx-caption text-whx-faint">
        <span>A CLI precisa de carregar o coletor de cotas. Reinicie-a neste chat e execute /usage para pedir uma leitura nativa.</span>
        {onActivateQuota && <button type="button" className={pill} onClick={onActivateQuota}>Reiniciar CLI para ativar cotas</button>}
      </div>}
      {usage.truncated && <p className="m-0 text-whx-caption text-whx-faint">Só foram lidos os registos mais recentes.</p>}
    </div>}
    {open && <AccountCardActions label={account.label} online={online} inUse={inUse} canUse={canUse} onUse={onUse} onLogin={onLogin} onLogout={onLogout} onRemove={onRemove} onEdit={onEdit} onExport={onExport}/>}
  </div>
}
