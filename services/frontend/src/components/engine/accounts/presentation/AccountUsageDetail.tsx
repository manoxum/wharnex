import { translate as uiText } from '../../../../lib/workspace/localization'
import { formatTokens, quotaWindowLabel, usageFreshness, weeklyQuota, type CliUsage, type UsageView } from '../../../../lib/engine'
import { QuotaMeter, UsageSpark } from './UsageMeters'

type Props = { usage: CliUsage; view: UsageView; weeklyTitle: string }

export function AccountUsageDetail({ usage, view, weeklyTitle }: Props) {
  const weekly = weeklyQuota(usage.limits)
  return <div className="grid min-w-0 gap-5">
    <section aria-label={uiText('Usage limits')} className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="!m-0 !text-whx-label !font-semibold">{uiText('Usage limits')}</h3>{usageFreshness(usage) && <small className="text-whx-caption text-whx-faint">{usageFreshness(usage)}</small>}</div>
      {usage.limits ? <div className={`grid grid-cols-1 gap-3 ${usage.limits.primary && usage.limits.secondary ? '@min-[560px]/account:grid-cols-2' : ''}`}>
        <QuotaMeter label={quotaWindowLabel(usage.limits.primary, 'primary').label} limit={usage.limits.primary} view={view} percentTitle={weekly === usage.limits.primary ? weeklyTitle : undefined}/>
        <QuotaMeter label={quotaWindowLabel(usage.limits.secondary, 'secondary').label} limit={usage.limits.secondary} view={view} percentTitle={weekly === usage.limits.secondary ? weeklyTitle : undefined}/>
      </div> : <p className="!m-0 !text-whx-caption !text-whx-faint">{uiText('Ainda sem limites registados para esta conta.')}</p>}
    </section>
    <section aria-label={uiText('Token activity')} className="grid min-w-0 gap-4 rounded-lg border border-whx-border-soft bg-whx-surface p-4">
      <div className="flex items-baseline justify-between gap-2"><h3 className="!m-0 !text-whx-label !font-semibold">{uiText('Token activity')}</h3><span className="text-whx-caption text-whx-faint">{uiText('Tokens')}</span></div>
      <dl className="!m-0 grid grid-cols-3 gap-3">
        {([['Hoje', usage.today], ['7 dias', usage.last7d], ['30 dias', usage.last30d]] as const).map(([label, value]) => <div key={label} className="grid gap-1"><dt className="text-whx-caption text-whx-faint">{uiText(label)}</dt><dd className="!m-0 font-mono text-whx-title font-medium tabular-nums text-whx-text">{formatTokens(value)}</dd></div>)}
      </dl>
      <UsageSpark days={usage.days}/>
    </section>
  </div>
}
