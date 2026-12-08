import { translate as uiText, interfaceLocale } from '../../../../lib/workspace/localization'
import { displayPercent, formatReset, type CliUsageLimit, type UsageView } from '../../../../lib/engine'

export function QuotaMeter({ label, limit, view = 'remaining', percentTitle }: { percentTitle?: string; label: string; limit: CliUsageLimit | null | undefined; view?: UsageView }) {
  if (!limit) return null
  const percent = displayPercent(limit.usedPercent, view)
  const used = Math.max(0, Math.min(100, limit.usedPercent))
  const tone = used >= 90 ? 'bg-whx-danger' : used >= 70 ? 'bg-whx-warning' : 'bg-whx-accent'
  return <div className="grid min-w-0 gap-3 rounded-lg border border-whx-border-soft bg-whx-surface p-4" role="meter" aria-label={uiText(label)} aria-valuetext={`${percent}% ${uiText(view === 'remaining' ? 'Restante' : 'Usado').toLocaleLowerCase()}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
    <div className="flex items-center justify-between gap-3 text-whx-label"><strong className="font-medium text-whx-text">{uiText(label)}</strong><span title={percentTitle} className="font-mono text-whx-title font-semibold text-whx-text">{Math.round(percent)}%</span></div>
    <div className="h-1.5 overflow-hidden rounded-full bg-whx-muted" aria-hidden="true"><div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}/></div>
    <small className="truncate text-whx-caption text-whx-faint">{uiText(view === 'remaining' ? 'Restante' : 'Usado')}{limit.resetsAt ? ` · ${formatReset(limit.resetsAt)}` : ''}</small>
  </div>
}

/** Daily token bars for the last two weeks; the latest sample is highlighted. */
export function UsageSpark({ days }: { days: Array<{ date: string; tokens: number }> }) {
  const recent = days.slice(-14)
  if (recent.length < 2) return null
  const peak = Math.max(1, ...recent.map((entry) => entry.tokens))
  const date = (value: string) => {
    const parsed = new Date(`${value}T00:00:00`)
    return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(interfaceLocale(), { day: 'numeric', month: 'short' })
  }
  return <figure className="!m-0 grid gap-2" aria-label={uiText('Daily token usage')}><div className="flex h-16 items-end gap-1" aria-hidden="true">
    {recent.map((entry, index) => <div key={entry.date} title={`${entry.date} · ${entry.tokens}`}
      className={`w-full min-w-1 rounded-[3px] ${index === recent.length - 1 ? 'bg-whx-accent' : 'bg-whx-accent/40'}`} style={{ height: `${Math.max(8, (entry.tokens / peak) * 100)}%` }}/>)}
  </div><figcaption className="flex justify-between text-whx-caption text-whx-faint"><span>{date(recent[0].date)}</span><span>{date(recent[recent.length - 1].date)}</span></figcaption></figure>
}
